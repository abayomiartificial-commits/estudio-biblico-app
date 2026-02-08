import fs from 'fs';
const data = JSON.parse(fs.readFileSync('reina_valera_1960_mobile.json', 'utf8'));

console.log('--- Page 0 (FULL CONTENT) ---');
console.log(data.pages[0].content);
console.log('-----------------------------');
