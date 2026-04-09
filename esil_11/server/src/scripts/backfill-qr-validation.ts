/**
 * Backfill script: генерирует и сохраняет QR-коды в БД для всего оборудования.
 *
 * 1. Исправляет пробелы в inventoryNumber
 * 2. Проверяет дубликаты
 * 3. Генерирует QR-код (base64 PNG) и записывает в поле qrCode
 * 4. Пропускает записи без inventoryNumber (с логом)
 *
 * Безопасен для повторного запуска — перезаписывает qrCode только если его нет.
 * С флагом --force перегенерирует все QR-коды.
 *
 * Usage:
 *   npx ts-node src/scripts/backfill-qr-validation.ts          # только пустые
 *   npx ts-node src/scripts/backfill-qr-validation.ts --force   # все перегенерировать
 */

import { PrismaClient } from '@prisma/client';
import QRCode from 'qrcode';

const prisma = new PrismaClient();
const forceRegenerate = process.argv.includes('--force');

async function generateQRDataUrl(inventoryNumber: string): Promise<string> {
  return QRCode.toDataURL(inventoryNumber, {
    width: 300,
    margin: 1,
    errorCorrectionLevel: 'H',
  });
}

async function main() {
  console.log('=== QR Code Backfill ===\n');
  if (forceRegenerate) {
    console.log('Mode: FORCE — перегенерация всех QR-кодов\n');
  }

  const allEquipment = await prisma.equipment.findMany({
    select: { id: true, inventoryNumber: true, name: true, qrCode: true },
  });

  console.log(`Total equipment records: ${allEquipment.length}\n`);

  // 1. Fix whitespace
  const whitespaceIssues = allEquipment.filter(
    (e) => e.inventoryNumber && e.inventoryNumber !== e.inventoryNumber.trim()
  );
  if (whitespaceIssues.length > 0) {
    console.log(`FIXING: ${whitespaceIssues.length} inventoryNumbers with whitespace:`);
    for (const e of whitespaceIssues) {
      const trimmed = e.inventoryNumber.trim();
      console.log(`  - [${e.id}] "${e.inventoryNumber}" -> "${trimmed}"`);
      await prisma.equipment.update({
        where: { id: e.id },
        data: { inventoryNumber: trimmed },
      });
      e.inventoryNumber = trimmed;
    }
    console.log();
  }

  // 2. Check duplicates
  const invMap = new Map<string, typeof allEquipment>();
  for (const e of allEquipment) {
    const key = e.inventoryNumber.trim();
    if (!invMap.has(key)) invMap.set(key, []);
    invMap.get(key)!.push(e);
  }
  const duplicates = [...invMap.entries()].filter(([, items]) => items.length > 1);
  if (duplicates.length > 0) {
    console.log(`WARNING: ${duplicates.length} duplicate inventoryNumbers:`);
    duplicates.forEach(([inv, items]) => {
      console.log(`  "${inv}": ${items.map((e) => e.id).join(', ')}`);
    });
    console.log('  Resolve duplicates manually before relying on QR scan.\n');
  }

  // 3. Generate & store QR codes
  const toProcess = forceRegenerate
    ? allEquipment.filter((e) => e.inventoryNumber && e.inventoryNumber.trim() !== '')
    : allEquipment.filter((e) => !e.qrCode && e.inventoryNumber && e.inventoryNumber.trim() !== '');

  const skipped = allEquipment.filter(
    (e) => !e.inventoryNumber || e.inventoryNumber.trim() === ''
  );

  if (skipped.length > 0) {
    console.log(`SKIPPED (no inventoryNumber): ${skipped.length} records`);
    skipped.forEach((e) => console.log(`  - [${e.id}] ${e.name}`));
    console.log();
  }

  if (toProcess.length === 0) {
    console.log('Nothing to process — all QR codes are up to date.\n');
  } else {
    console.log(`Generating QR codes for ${toProcess.length} equipment...\n`);
    let count = 0;
    for (const e of toProcess) {
      const qrCode = await generateQRDataUrl(e.inventoryNumber);
      await prisma.equipment.update({
        where: { id: e.id },
        data: { qrCode },
      });
      count++;
      if (count % 50 === 0) {
        console.log(`  ...processed ${count}/${toProcess.length}`);
      }
    }
    console.log(`  Done: ${count} QR codes generated and saved.\n`);
  }

  // Summary
  const totalWithQR = allEquipment.length - skipped.length;
  console.log('=== Summary ===');
  console.log(`Equipment with QR: ${totalWithQR}/${allEquipment.length}`);
  console.log('Backfill complete!');
}

main()
  .catch((e) => {
    console.error('Script failed:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
