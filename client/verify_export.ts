import Papa from 'papaparse';
import fs from 'fs';

const data = [
    { id: 1, name: 'Test Name', title: 'Test Title' },
    { id: 2, name: '中文测试', title: 'Title 2' }
];

const csv = Papa.unparse(data);
// Simulate the BOM addition logic from useCSV.ts
const bom = '\uFEFF';
const content = bom + csv;

fs.writeFileSync('test_export_check.csv', content, { encoding: 'utf8' });

console.log('File created: test_export_check.csv');

// Verify BOM
const buffer = fs.readFileSync('test_export_check.csv');
if (buffer[0] === 0xEF && buffer[1] === 0xBB && buffer[2] === 0xBF) {
    console.log('SUCCESS: BOM found!');
} else {
    console.error('FAILURE: BOM NOT found!');
    process.exit(1);
}
