import Papa from "npm:papaparse@5.4.1"
import { csvToRows, CSV_TEMPLATE } from "file:///home/claude/lastminute-ai/src/features/admin/questionCsv.ts"
let bad = 0; const ok = (c: boolean, m: string) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) bad++ }
const parse = (t: string) => (Papa as any).parse(t, { header: true, skipEmptyLines: true }).data
let r = csvToRows(parse(CSV_TEMPLATE))
ok(r.rows.length === 3 && r.problems.length === 0, "the downloadable template is itself valid (3 rows, 0 problems)")
ok(r.rows[1].options?.length === 4 && r.rows[1].correct === "2" && r.rows[1].premium === true, "MCQ: 4 options, letter B becomes position 2, premium=yes")
ok(r.rows[0].premium === false && r.rows[0].chapter === "1" && r.rows[2].marks === "8", "short question: not premium, chapter and marks read")
const messy = `Chapter,TYPE,Marks,Question,Answer,Option_A,Option_B,Correct,Premium
1,MCQ,1,"Q with ""quotes"" and, a comma","Ans",Yes,No,b,TRUE
,essay,2,Bad type,x,,,,
,short,2,,x,,,,
,short,2,Q ok,,,,,
,mcq,1,One option only,x,only,,A,
,mcq,1,Wrong letter,x,a,b,D,
,short,2,"Multi
line question",Multi line answer,,,,`
r = csvToRows(parse(messy))
ok(r.rows.length === 2, "keeps only the 2 good rows (quoted comma + multi-line cell)")
ok(r.rows[0].question === 'Q with "quotes" and, a comma' && r.rows[0].correct === "2" && r.rows[0].premium === true, "quotes, commas, lowercase letter and TRUE are handled; headers are case-insensitive")
ok(r.problems.length === 5 && r.problems[0].startsWith("Line 3") && r.problems.some((p) => p.includes("at least 2 options")) && r.problems.some((p) => p.includes("A-B")), "5 problem rows are reported with line numbers and reasons")
ok(csvToRows([]).rows.length === 0, "empty file gives no rows")
Deno.exit(bad)
