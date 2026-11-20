# Delivery Challan — sample 25896

Source: user-provided `25896.pdf` (one-page scanned document). The sample is used as a layout guide, not as a production record.

## Print format
- Branded letterhead and reference logo; full company details can be replaced from Settings.
- ORDER NO / ORDER DATE at left, CHALLAN badge centered, CHALLAN NO / CHALLAN DATE at right.
- MR/MRS/MESSERS customer and ADDRESS, plus an optional VAT CHALLAN NO.
- Exactly three table columns: SL NO., PARTICULARS, QUANTITY.
- Each item: product / description, packing or reels, gross weight, batch number and delivered net weight in kilograms.
- Preserve a large clear area inside the table for the client's stamp / manual receiving notes.
- Include: "Received the above materials in good condition.", Received by and Authorized Signature.
- NO RATE, AMOUNT, SALES VAT OR GRAND TOTAL on challans. Those belong to Bills.

## Operations
1. In Portal → Challans, choose New Challan.
2. Select a customer, delivery date, optionally ORDER NO, ORDER DATE, VAT CHALLAN NO.
3. Add line items with QUANTITY, PACKING / REELS, GROSS WEIGHT, BATCH NO.
4. Save; the challan number is assigned atomically by the counter configured in Settings.
5. Print with the Challans table Print action; only staff with `challans.read` may access it.
6. Existing issued challans remain immutable; do not edit physical historical documents to revise balances.

Known limitations: layout is matched to the reference and preview PDF, but no physical printer calibration has been performed. This project still needs the Firebase/Google Drive/Vercel environment configured. Do not import sample challan #25896 as an actual new issue automatically.
