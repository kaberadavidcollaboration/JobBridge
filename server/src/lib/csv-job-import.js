const MAX_CSV_BYTES = 500_000;
const MAX_IMPORT_ROWS = 100;

const columnAliases = {
  title: ["title", "job title"],
  organization: ["organization", "company", "employer"],
  location: ["location"],
  location_type: ["location type"],
  contract_type: ["contract type", "employment type"],
  category: ["category", "job category"],
  summary: ["summary"],
  description: [
    "description",
    "job description",
    "job_description",
    "full description",
    "full job description",
    "full_description",
    "full_job_description",
  ],
  official_apply_url: ["official_apply_url", "application_url", "apply_url"],
  source_url: ["source_url"],
  deadline_at: ["deadline_at", "deadline", "closing date"],
};

function readCsvRows(csv) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;

  for (let index = 0; index < csv.length; index += 1) {
    const character = csv[index];
    if (quoted) {
      if (character === '"' && csv[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        field += character;
      }
    } else if (character === '"' && field.length === 0) {
      quoted = true;
    } else if (character === ",") {
      row.push(field);
      field = "";
    } else if (character === "\n" || character === "\r") {
      row.push(field);
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
      field = "";
      if (character === "\r" && csv[index + 1] === "\n") index += 1;
    } else {
      field += character;
    }
  }

  if (quoted) throw new Error("The CSV contains an unclosed quoted field.");
  row.push(field);
  if (row.some((value) => value.trim())) rows.push(row);
  return rows;
}

export function parseJobsCsv(csv) {
  if (typeof csv !== "string" || !csv.trim()) {
    throw new Error("Choose a non-empty CSV file.");
  }
  if (Buffer.byteLength(csv, "utf8") > MAX_CSV_BYTES) {
    throw new Error("CSV files must be 1 MB or smaller.");
  }

  const rows = readCsvRows(csv);
  if (rows.length < 2) throw new Error("The CSV must include a header and at least one job.");

  const headers = rows[0].map((header, index) =>
    (index === 0 ? header.replace(/^\uFEFF/, "") : header).trim().toLowerCase(),
  );
  if (headers.some((header) => !header)) {
    throw new Error("Every CSV column must have a header.");
  }
  if (new Set(headers).size !== headers.length) {
    throw new Error("The CSV contains duplicate column headers.");
  }

  const headerIndexes = new Map(headers.map((header, index) => [header, index]));
  const findColumn = (aliases) => aliases.find((alias) => headerIndexes.has(alias));
  const requiredAliases = {
    title: columnAliases.title,
    organization: columnAliases.organization,
    location: columnAliases.location,
    official_apply_url: columnAliases.official_apply_url,
  };
  const missingColumns = Object.entries(requiredAliases)
    .filter(([, aliases]) => !findColumn(aliases))
    .map(([field]) => field);
  if (missingColumns.length) {
    throw new Error(`CSV is missing required columns: ${missingColumns.join(", ")}.`);
  }

  const dataRows = rows.slice(1);
  if (dataRows.length > MAX_IMPORT_ROWS) {
    throw new Error(`Import up to ${MAX_IMPORT_ROWS} jobs at a time.`);
  }

  return dataRows.map((values, index) => {
    if (values.length !== headers.length) {
      return {
        row: index + 2,
        error: `Expected ${headers.length} columns but found ${values.length}.`,
      };
    }
    const valueFor = (aliases) => {
      const header = findColumn(aliases);
      return header === undefined ? "" : (values[headerIndexes.get(header)] || "").trim();
    };
    const description = valueFor(columnAliases.description);
    const summary = valueFor(columnAliases.summary) || description;
    const location = valueFor(columnAliases.location);

    return {
      row: index + 2,
      job: {
        title: valueFor(columnAliases.title),
        organization: valueFor(columnAliases.organization),
        location,
        location_type: valueFor(columnAliases.location_type) || location,
        contract_type: valueFor(columnAliases.contract_type) || "Full-time",
        category: valueFor(columnAliases.category) || "General",
        summary,
        description: description || summary,
        official_apply_url: valueFor(columnAliases.official_apply_url),
        source_url: valueFor(columnAliases.source_url) || null,
        deadline_at: valueFor(columnAliases.deadline_at) || null,
        source_name: "CSV import",
      },
    };
  });
}
