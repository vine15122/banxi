# ບັນຊີລາຍຮັບ-ລາຍຈ່າຍ (banxi)

HTML + CSS + JavaScript, ບໍ່ຕ້ອງ build. ຂໍ້ມູນຢູ່ໃນ IndexedDB ຂອງມືຖື.

## ເອົາຂຶ້ນເວັບ (ຕ້ອງເປັນ HTTPS)
ອັບໂຫຼດໄຟລ໌ທັງໝົດໃນໂຟນເດີນີ້ໄປ Cloudflare Pages ຫຼື GitHub Pages.
**ຢ່າອັບໂຫຼດໄຟລ໌ຂໍ້ມູນ (.json) ຂຶ້ນເວັບ** ເພາະຄົນອື່ນຈະເປີດອ່ານໄດ້.

## ຕິດຕັ້ງໃນ iPhone
1. ເປີດ URL ໃນ Safari → ປຸ່ມແຊຣ໌ → "Add to Home Screen"
2. ເປີດແອັບຈາກໜ້າຈໍຫຼັກ **ກ່ອນ** ແລ້ວຈຶ່ງນຳເຂົ້າຂໍ້ມູນ (Safari ກັບແອັບເກັບຂໍ້ມູນແຍກກັນ)

## ລອງໃນຄອມ
`python3 -m http.server 8000` ແລ້ວເປີດ http://localhost:8000

## ແກ້ໂຄ້ດ
ແກ້ແລ້ວຕ້ອງປ່ຽນເລກ `V` ໃນ `sw.js` ທຸກເທື່ອ, ບໍ່ດັ່ງນັ້ນມືຖືຈະໃຊ້ໄຟລ໌ເກົ່າ.

| ໄຟລ໌ | ໜ້າທີ່ |
|---|---|
| app.js | ໜ້າຈໍ ແລະ ປຸ່ມ |
| db.js | IndexedDB, backup, PIN |
| parser.js | ອ່ານ `30+200+76`, ວັນທີ |
| slip.js | OCR ແລະ ແປສະລິບ |
| rules.js | ກົດບັນຊີ, % ຫວຍ, ກັນຊ້ຳ |
| carry.js | ຍອດຍົກ |
| report.js | ຄິດຍອດ, Excel, PDF |
| lib/ | Tesseract.js, SheetJS, PDF.js |
