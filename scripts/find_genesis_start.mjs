import fs from 'fs';
const data = JSON.parse(fs.readFileSync('reina_valera_1960_mobile.json', 'utf8'));

console.log('Searching for Genesis start...');
for (const page of data.pages) {
    if (page.content.includes('GÉNESIS') && page.content.includes('CAPÍTULO 1')) {
        console.log(`Potential start on page: ${page.page}`);
        console.log('--- CONTENT ---');
        console.log(page.content.substring(0, 1000));
        // break; No break, let's see if there are multiple (e.g. summary and text)
    }
}
