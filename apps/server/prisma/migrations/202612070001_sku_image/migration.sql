-- Existing SKUs keep using their product cover until a SKU image is set.
ALTER TABLE `Sku` ADD COLUMN `image` VARCHAR(500) NULL;
