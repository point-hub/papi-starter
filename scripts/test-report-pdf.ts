import fs from 'fs';
import PDFDocument from 'pdfkit';
import { parseStringPromise } from 'xml2js';

/* ---------- Types ---------- */

type TestCase = {
  suite: string;
  name: string;
  time: number;
  failed: boolean;
  failureMessage?: string;
};

type XmlAttributes = {
  name?: string;
  time?: string;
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

type XmlTestSuites = {
  testsuites: {
    testsuite: XmlTestSuite[];
  };
};

/* ---------- Constants ---------- */

const MAX_MESSAGE_LENGTH = 200;
const ANSI_PATTERN = new RegExp(String.raw`\u001b\[[0-9;]*m`, 'g');

/* ---------- Helpers ---------- */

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

/**
 * Recursively collect ALL testcases from Bun JUnit XML
 */
const collectTestCases = (
  suite: XmlTestSuite,
  parentName = '',
  results: TestCase[] = [],
): TestCase[] => {
  const currentName =
    suite.$?.name
      ? parentName
        ? `${parentName} › ${suite.$.name}`
        : suite.$.name
      : parentName;

  // Collect testcases at this level
  if (suite.testcase) {
    for (const test of suite.testcase) {
      const failed = Boolean(test.failure && test.failure.length > 0);

      results.push({
        suite: currentName,
        name: test.$.name ?? '(unnamed test)',
        time: Number(test.$.time ?? 0) * 1000,
        failed,
        failureMessage: failed ? getFailureMessage(test.failure?.[0]) : undefined,
      });
    }
  }

  // Recurse into nested test suites
  if (suite.testsuite) {
    for (const child of suite.testsuite) {
      collectTestCases(child, currentName, results);
    }
  }

  return results;
};

const groupBySuite = (tests: TestCase[]): Map<string, TestCase[]> => {
  const grouped = new Map<string, TestCase[]>();

  for (const t of tests) {
    const list = grouped.get(t.suite);
    if (list) {
      list.push(t);
    } else {
      grouped.set(t.suite, [t]);
    }
  }

  return grouped;
};

const formatTimestamp = (date: Date, isFormattingFilename = false): string => {
  const pad = (n: number): string => n.toString().padStart(2, '0');

  const yyyy = date.getFullYear();
  const mm = pad(date.getMonth() + 1);
  const dd = pad(date.getDate());
  const hh = pad(date.getHours());
  const min = pad(date.getMinutes());
  const sec = pad(date.getSeconds());

  if (isFormattingFilename) {
    return `${yyyy}${mm}${dd}-${hh}${min}${sec}`;
  }

  return `${yyyy}-${mm}-${dd} ${hh}:${min}:${sec}`;
};

const generate = async (): Promise<void> => {
  const REPORT_DIR = 'test-reports';
  if (!fs.existsSync(REPORT_DIR)) {
    fs.mkdirSync(REPORT_DIR, { recursive: true });
  }

  const xml = fs.readFileSync(`${REPORT_DIR}/test-report.xml`, 'utf8');
  const parsed = await parseStringPromise(xml) as XmlTestSuites;

  const rootSuites = parsed.testsuites.testsuite;

  const testCases: TestCase[] = [];
  for (const suite of rootSuites) {
    collectTestCases(suite, '', testCases);
  }

  const failedCases = testCases.filter(t => t.failed);
  const total = testCases.length;
  const failed = failedCases.length;
  const passed = total - failed;

  /* ---------- PDF ---------- */
  const pdfPath = `${REPORT_DIR}/test-${formatTimestamp(new Date(), true)}.pdf`;

  const doc = new PDFDocument({ margin: 25 });
  doc.pipe(fs.createWriteStream(pdfPath));

  const left = doc.page.margins.left;
  const contentWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;

  // Header
  doc.moveDown();
  doc.moveTo(25, doc.y).lineTo(575, doc.y).stroke();
  doc.moveDown();

  doc.fontSize(12).text('TEST REPORT - PAPI STARTER');
  doc.fontSize(8).text(`${formatTimestamp(new Date())}`);
  doc.moveDown();

  // Summary
  doc.fontSize(10).text(`Total tests: ${total}`);
  doc.text(`Passed: ${passed}`);
  doc.text(`Failed: ${failed}`);
  doc.moveDown();

  doc.moveTo(25, doc.y).lineTo(575, doc.y).stroke();
  doc.moveDown();

  // Failed tests summary
  if (failed > 0) {
    doc
      .fontSize(11)
      .font('Helvetica-Bold')
      .fillColor('red')
      .text(`FAILED TESTS (${failed})`);
    doc.moveDown(0.5);

    for (const [suite, tests] of groupBySuite(failedCases)) {
      doc
        .fontSize(10)
        .font('Helvetica-Bold')
        .fillColor('black')
        .text(`${suite}  (${tests.length} failed)`, left, doc.y, { width: contentWidth });
      doc.moveDown(0.25);

      for (const test of tests) {
        doc
          .fontSize(10)
          .font('Helvetica-Bold')
          .fillColor('red')
          .text(`[FAIL] ${test.name}`, left + 10, doc.y, { width: contentWidth - 10 });

        doc
          .fontSize(8)
          .font('Helvetica')
          .fillColor('#555555')
          .text(test.failureMessage ?? '', left + 25, doc.y, { width: contentWidth - 25 });

        doc.moveDown(0.4);
      }

      doc.moveDown(0.25);
    }

    doc.x = left;
    doc.fillColor('black').font('Helvetica');

    doc.moveTo(25, doc.y).lineTo(575, doc.y).stroke();
    doc.moveDown();
  }

  // Details
  let lastSuite = '';

  for (const test of testCases) {
    if (test.suite !== lastSuite) {
      doc.moveDown(0.5);
      doc.fontSize(10).font('Helvetica-Bold').fillColor('black').text(test.suite, left, doc.y);
      doc.moveDown(0.25);
      lastSuite = test.suite;
    }

    if (test.failed) {
      doc
        .fontSize(10)
        .font('Helvetica-Bold')
        .fillColor('red')
        .text(`[FAIL] ${test.name}`, left, doc.y);
    } else {
      doc
        .fontSize(10)
        .font('Helvetica')
        .fillColor('black')
        .text(`[PASS] ${test.name} (${test.time.toFixed(0)} ms)`, left, doc.y);
    }
  }

  doc.end();

  console.log(`PDF report saved to ${pdfPath}`);
};

generate().catch((err: unknown) => {
  console.error('Failed to generate test PDF report:', err);
  process.exit(1);
});