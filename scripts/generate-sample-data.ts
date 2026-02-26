// Generate a CSV file with 1000 fake users for testing
import * as fs from "fs";
import * as path from "path";
import { faker } from "@faker-js/faker";

const OUTPUT = path.join(__dirname, "..", "data", "sample-users.csv");
const COUNT = 1000;

function main() {
    const dataDir = path.dirname(OUTPUT);
    if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

    let csv = "userId,balanceUSD\n";
    let total = 0n;

    for (let i = 0; i < COUNT; i++) {
        const userId = faker.internet.username().replace(/[,\n]/g, "_") + "_" + i;
        const balance = Math.floor(Math.random() * 500000) + 100; // $100 - $500,100
        csv += `${userId},${balance}\n`;
        total += BigInt(balance);
    }

    fs.writeFileSync(OUTPUT, csv);
    console.log(`Generated ${COUNT} users to ${OUTPUT}`);
    console.log(`Total liabilities: $${total.toString()}`);
}

main();
