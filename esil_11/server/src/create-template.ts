import * as fs from 'fs';
import * as path from 'path';
import Docxtemplater from 'docxtemplater';
import PizZip from 'pizzip';

// Создание минимального валидного Word документа
const createWordTemplate = () => {
  const templateContent = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <w:p>
      <w:pPr><w:jc w:val="center"/></w:pPr>
      <w:r><w:rPr><w:b/><w:sz w:val="32"/></w:rPr><w:t>АКТ {actType} ОБОРУДОВАНИЯ</w:t></w:r>
    </w:p>
    <w:p>
      <w:pPr><w:jc w:val="center"/></w:pPr>
      <w:r><w:t>№ {actNumber} от {actDay} {actMonth} {actYear} г.</w:t></w:r>
    </w:p>
    <w:p><w:r><w:t></w:t></w:r></w:p>
    <w:p><w:r><w:t>Получатель: {receiverName}</w:t></w:r></w:p>
    <w:p><w:r><w:t>Отдел: {toDepartment}</w:t></w:r></w:p>
    <w:p><w:r><w:t>Должность: {receiverPosition}</w:t></w:r></w:p>
    <w:p><w:r><w:t></w:t></w:r></w:p>
    <w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Оборудование:</w:t></w:r></w:p>
    <w:p w:rsidR="00000000" w:rsidRDefault="00000000">
      {#equipment}
      <w:r><w:t>{index}. {name} (Инв. №{inventoryNumber}) - {model}</w:t></w:r>
      <w:br/>
      {/equipment}
    </w:p>
    <w:p><w:r><w:t></w:t></w:r></w:p>
    {#notes}
    <w:p><w:r><w:t>Примечания: {notes}</w:t></w:r></w:p>
    {/notes}
    <w:p><w:r><w:t></w:t></w:r></w:p>
    <w:p><w:r><w:t>Передал: _________________</w:t></w:r></w:p>
    <w:p><w:r><w:t>Принял: _________________ {receiverName}</w:t></w:r></w:p>
  </w:body>
</w:document>`;

  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

  const zip = new PizZip();
  zip.file('word/document.xml', templateContent);
  zip.file('_rels/.rels', rels);
  zip.file('[Content_Types].xml', contentTypes);

  const buffer = zip.generate({ type: 'nodebuffer', compression: 'DEFLATE' });
  
  const templateDir = path.join(__dirname, '../templates');
  if (!fs.existsSync(templateDir)) {
    fs.mkdirSync(templateDir, { recursive: true });
  }
  
  const templatePath = path.join(templateDir, 'act-template.docx');
  fs.writeFileSync(templatePath, buffer);
  
  console.log('✅ Шаблон act-template.docx создан успешно:', templatePath);
};

createWordTemplate();
