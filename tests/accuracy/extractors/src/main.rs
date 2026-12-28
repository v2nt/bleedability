//! Runs one extractor over many pages, with the same pipe protocol as `bleedability --stream`:
//! requests are `LENGTH URL\n<bytes>`, answers `ok LENGTH\n<bytes>` or `error LENGTH\n<bytes>`.
use std::io::{self, BufRead, Read, Write};
use std::panic;

type Text = Result<String, String>;

fn smoothie(html: &str, url: &str, mode: dom_smoothie::TextMode) -> Text {
    let cfg = dom_smoothie::Config { text_mode: mode, ..Default::default() };
    let mut r = dom_smoothie::Readability::new(html, Some(url), Some(cfg)).map_err(|e| e.to_string())?;
    r.parse().map(|a| a.text_content.to_string()).map_err(|e| e.to_string())
}

fn trafilatura(html: &str, url: &str) -> Text {
    let options = rs_trafilatura::Options { url: Some(url.to_string()), ..Default::default() };
    rs_trafilatura::extract_with_options(html, &options).map(|r| r.content_text).map_err(|e| e.to_string())
}

fn main() -> io::Result<()> {
    let engine = std::env::args().nth(1).unwrap_or_default();
    let run: fn(&str, &str) -> Text = match engine.as_str() {
        "dom_smoothie" => |h, u| smoothie(h, u, dom_smoothie::TextMode::Formatted),
        "dom_smoothie-raw" => |h, u| smoothie(h, u, dom_smoothie::TextMode::Raw),
        "rs-trafilatura" => trafilatura,
        _ => {
            eprintln!("usage: accuracy-extractors dom_smoothie|dom_smoothie-raw|rs-trafilatura");
            std::process::exit(2);
        }
    };
    panic::set_hook(Box::new(|_| {}));
    let mut input = io::stdin().lock();
    let mut output = io::stdout().lock();
    let mut line = String::new();
    while input.read_line(&mut line)? > 0 {
        let mut parts = line.split_whitespace();
        let length: usize = parts.next().and_then(|n| n.parse().ok()).ok_or(io::ErrorKind::InvalidData)?;
        let url = parts.next().unwrap_or("https://example.com/").to_string();
        let mut bytes = vec![0; length];
        input.read_exact(&mut bytes)?;
        let html = String::from_utf8_lossy(&bytes);
        let answer = panic::catch_unwind(|| run(&html, &url)).unwrap_or_else(|_| Err("panicked".into()));
        let (word, text) = match answer {
            Ok(t) => ("ok", t),
            Err(t) => ("error", t),
        };
        write!(output, "{word} {}\n{text}", text.len())?;
        output.flush()?;
        line.clear();
    }
    Ok(())
}
