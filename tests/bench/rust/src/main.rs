//! `bench-tools TOOL stdout < PAGES.stream` or `bench-tools TOOL files IN_DIR OUT_DIR`:
//! article HTML of every page in one process, on one thread. Ends with "pages N empty N failed N" on stderr.
use std::{error::Error, fs, io::BufRead, io::Read, io::Write, path::Path};

const URL: &str = "https://example.com/a/";

fn extract(tool: &str, html: &str) -> Result<String, Box<dyn Error>> {
    if tool == "dom_smoothie" {
        return match dom_smoothie::Readability::new(html, Some(URL), None)?.parse() {
            // It found no article, which is an answer.
            Err(dom_smoothie::ReadabilityError::GrabFailed) => Ok(String::new()),
            r => Ok(r?.content.to_string()),
        };
    }
    let options = rs_trafilatura::Options { url: Some(URL.to_string()), ..Default::default() };
    Ok(rs_trafilatura::extract_with_options(html, &options)?.content_html.unwrap_or_default())
}

#[derive(Default)]
struct Counts {
    pages: u32,
    empty: u32,
    failed: u32,
}

// A page that fails is written as nothing and counted; it does not end the run.
fn article(tool: &str, page: &[u8], counts: &mut Counts) -> String {
    counts.pages += 1;
    let result = extract(tool, &String::from_utf8_lossy(page));
    match &result {
        Ok(html) => counts.empty += u32::from(html.is_empty()),
        Err(_) => counts.failed += 1,
    }
    result.unwrap_or_default()
}

fn main() -> Result<(), Box<dyn Error>> {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let mut counts = Counts::default();
    run(&args, &mut counts)?;
    eprintln!("pages {} empty {} failed {}", counts.pages, counts.empty, counts.failed);
    Ok(())
}

fn run(args: &[String], counts: &mut Counts) -> Result<(), Box<dyn Error>> {
    if args[1] == "stdout" {
        // The stream holds, per page, a line "BYTES URL" and then the page.
        let mut input = std::io::stdin().lock();
        let mut out = std::io::stdout().lock();
        let mut head = String::new();
        while input.read_line(&mut head)? > 0 {
            let mut page = vec![0; head.split(' ').next().unwrap_or_default().parse()?];
            input.read_exact(&mut page)?;
            out.write_all(article(&args[0], &page, counts).as_bytes())?;
            head.clear();
        }
        return Ok(());
    }
    let mut names: Vec<_> = fs::read_dir(&args[2])?.map(|e| e.map(|e| e.file_name())).collect::<Result<_, _>>()?;
    names.sort();
    for name in names {
        let page = fs::read(Path::new(&args[2]).join(&name))?;
        fs::write(Path::new(&args[3]).join(&name), article(&args[0], &page, counts))?;
    }
    Ok(())
}
