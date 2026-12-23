---
select: |
  bun -e '
    for (const glob of ["README.md", "docs/**/*.md"]) {
      for await (const path of new Bun.Glob(glob).scan({onlyFiles: true})) {
        if (/^docs\/design(?:-session)?\.md$/.test(path)) continue
        const lines = (await Bun.file(path).text()).split(/\r?\n/)
        let start = 0, fence = ""
        function emit(end) {
          const text = lines.slice(start, end).join("\n")
          if (text.trim()) console.log(JSON.stringify({id: path + ":" + (start + 1), path, text, lines: [start + 1, end]}))
        }
        for (const [i, line] of lines.entries()) {
          const mark = /^\s*(```+|~~~+)/.exec(line)?.[1]
          if (mark) {
            if (!fence) fence = mark
            else if (mark.startsWith(fence)) fence = ""
          }
          if (!fence && /^#{1,6}\s/.test(line)) {
            emit(i)
            start = i
          }
        }
        emit(lines.length)
      }
    }
  '
criteria:
  true: "A nested case asks again whether its parent condition holds or repeats the already established subject in the child match."
  false: "The child asks only a new question, the inherited fact appears only in explanatory prose, or there is no nested match example."
---
Check one section of a user guide. In a nested matching example, let the parent path establish the subject. The child match should test only the remaining distinction. For a shared child check each parent path. The explanation may name the paths and describe their consequences. An independent root has no inherited context.
