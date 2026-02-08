import fs from 'fs';
const data = JSON.parse(fs.readFileSync('reina_valera_1960_mobile.json', 'utf8'));

const target = 'EL PRIMER LIBRO DE MOISÉS';
console.log(`Searching for "${target}"...`);
for (const page of data.pages) {
    if (page.content.includes(target)) {
        console.log(`Found on page: ${page.page}`);
        console.log('Snippet:', page.content.substring(0, 500));
        break;
    }
}
