import fs from 'fs';
const data = JSON.parse(fs.readFileSync('reina_valera_1960_mobile.json', 'utf8'));

[93, 94, 95].forEach(i => {
    const page = data.pages[i];
    if (page) {
        console.log(`\n\n--- PAGE INDEX ${i} (Page ${page.page}) ---`);
        console.log(page.content);
    }
});
