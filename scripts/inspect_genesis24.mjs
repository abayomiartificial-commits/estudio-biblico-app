import fs from 'fs';
const data = JSON.parse(fs.readFileSync('reina_valera_1960_mobile.json', 'utf8'));

console.log('Searching for Genesis 24...');
for (const page of data.pages) {
    if (page.content.includes('GÉNESIS 24')) {
        console.log(`Found on page: ${page.page}`);
        // Log the end of the page and start of next to see footnote separation
        console.log('--- CONTENT START ---');
        console.log(page.content);
        console.log('--- CONTENT END ---');
    }
}
