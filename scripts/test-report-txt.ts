import fs from 'fs';
import { parseStringPromise } from 'xml2js';

/* ---------- Types ---------- */

type TestCase = {
  file: string;
  name: string;
  failed: boolean;
  failureMessage?: string;
};

type XmlAttributes = {
  name?: string;
};

type XmlFailure = {
  _?: string;
  $?: {
    message?: string;
    type?: string;
  };
};

type XmlTestCase = {
  $: XmlAttributes;
  failure?: XmlFailure[];
};

type XmlTestSuite = {
  $?: XmlAttributes;
  testcase?: XmlTestCase[];
  testsuite?: XmlTestSuite[];
};

type XmlTestSuitesRoot = {
  testsuites: {
    testsuite: XmlTestSuite[];
  };
};

/* ---------- Constants ---------- */

const REPORT_DIR = 'test-reports';
const MAX_MESSAGE_LENGTH = 200;
const ANSI_PATTERN = new RegExp(String.raw`\u001b\[[0-9;]*m`, 'g');

/* ---------- Helpers ---------- */

const formatTimestamp = (date: Date, isFormattingFilename = false): string => {
  const pad = (n: number): string => n.toString().padStart(2, '0');

  const yyyy = date.getFullYear();
  const mm = pad(date.getMonth() + 1);
  const dd = pad(date.getDate());
  const hh = pad(date.getHours());
  const min = pad(date.getMinutes());
  const sec = pad(date.getSeconds());

  return isFormattingFilename
    ? `${yyyy}${mm}${dd}-${hh}${min}${sec}`
    : `${yyyy}-${mm}-${dd} ${hh}:${min}:${sec}`;
};

/**
 * Builds a short, single-line reason for a failure.
 * Uses the failure text, then the `message` attribute, then the `type` attribute.
 */
const getFailureMessage = (failure: XmlFailure | undefined): string => {
  const raw = failure?._ ?? failure?.$?.message ?? failure?.$?.type ?? '';

  const firstLine =
    raw
      .replace(ANSI_PATTERN, '')
      .split('\n')
      .map(line => line.trim())
      .find(line => line.length > 0) ?? 'No failure message';

  return firstLine.length > MAX_MESSAGE_LENGTH
    ? `${firstLine.slice(0, MAX_MESSAGE_LENGTH)}...`
    : firstLine;
};

const groupByFile = (tests: TestCase[]): Map<string, TestCase[]> => {
  const grouped = new Map<string, TestCase[]>();

  for (const t of tests) {
    const list = grouped.get(t.file);
    if (list) {
      list.push(t);
    } else {
      grouped.set(t.file, [t]);
    }
  }

  return grouped;
};

/* ---------- Read & Parse XML ---------- */

const xml = fs.readFileSync(`${REPORT_DIR}/test-report.xml`, 'utf8');
const parsed = (await parseStringPromise(xml)) as XmlTestSuitesRoot;

/* ---------- Collect Test Cases ---------- */

const cases: TestCase[] = [];

const walk = (suite: XmlTestSuite, file = ''): void => {
  const suiteName = suite.$?.name;
  const currentFile =
    suiteName && suiteName.endsWith('.spec.ts') ? suiteName : file;

  if (suite.testcase) {
    for (const t of suite.testcase) {
      const failure = t.failure?.[0];
      const failed = Boolean(t.failure && t.failure.length > 0);

      cases.push({
        file: currentFile || 'unknown',
        name: t.$.name ?? '(unnamed test)',
        failed,
        failureMessage: failed ? getFailureMessage(failure) : undefined,
      });
    }
  }

  if (suite.testsuite) {
    for (const child of suite.testsuite) {
      walk(child, currentFile);
    }
  }
};

for (const suite of parsed.testsuites.testsuite) {
  walk(suite);
}

/* ---------- Summary ---------- */

const failedCases = cases.filter(t => t.failed);
const failed = failedCases.length;

/* ---------- Failed Tests Section ---------- */

let failedSection = '';

if (failed > 0) {
  const failedByFile = groupByFile(failedCases);

  failedSection += `
FAILED TESTS (${failed})
${'-'.repeat(`FAILED TESTS (${failed})`.length)}
`;

  for (const [file, tests] of failedByFile) {
    failedSection += `${file}  (${tests.length} failed)\n`;
    for (const t of tests) {
      failedSection += `  ✗ ${t.name}\n`;
      failedSection += `      ${t.failureMessage}\n`;
    }
    failedSection += '\n';
  }
}

/* ---------- Output Text ---------- */

let out = `
TEST REPORT
=====================

Project      : PAPI STARTER
Generated at : ${formatTimestamp(new Date())}

SUMMARY
-------
Total Tests  : ${cases.length}
Passed       : ${cases.length - failed}
Failed       : ${failed}
${failedSection}
TEST CASES
----------
`;

for (const [file, tests] of groupByFile(cases)) {
  out += `${file}\n`;
  for (const t of tests) {
    out += `  ${t.failed ? '✗' : '✔'} ${t.name}\n`;
  }
  out += '\n';
}

out += `
OVERALL RESULT
--------------
${failed === 0 ? '✅ ALL TESTS PASSED' : '❌ TEST FAILURES'}`;

/* ---------- Write File ---------- */

if (!fs.existsSync(REPORT_DIR)) {
  fs.mkdirSync(REPORT_DIR, { recursive: true });
}

const txtPath = `${REPORT_DIR}/test-${formatTimestamp(new Date(), true)}.txt`;
fs.writeFileSync(txtPath, out.trim() + '\n');

/* ---------- Console Output ---------- */

console.log(`Report saved to ${txtPath}`);
if (failed > 0) {
  console.log(failedSection.trimEnd());
}