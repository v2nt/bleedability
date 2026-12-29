# blood.so and Angroys/mac-on-blood

The rules and format of both lists are unchecked. Read them first and shorten the text to fit.

## One line

> [bleedability](https://github.com/v2nt/bleedability): extracts the readable article from HTML as Markdown, HTML, text or JSON. A port of Mozilla Readability, as a program, a Blood library and a WebAssembly module.

## Pull request or post

> **Add bleedability**
>
> bleedability is a port of Mozilla Readability in Blood 0.0.26. With `--compat` it reproduces Readability's output on its 130 test pages; by default it also fixes problems that were reported to Readability.
>
> - The core has `caps: []`: it cannot reach files, the network or the clock.
> - The same core runs as WebAssembly in Node, with the command line running on `std.sys.MemFs` and `std.sys.Stdio.Capture`.
> - Programs for Linux (x86_64, arm64), macOS (Apple silicon) and Windows (x86_64). MIT licence, with parts from Readability under Apache-2.0.

For `Angroys/mac-on-blood`, add that the macOS program is for Apple silicon only, and send it only after someone has run the released program on a Mac.
