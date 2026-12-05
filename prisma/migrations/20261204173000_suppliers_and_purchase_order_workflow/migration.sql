CREATE TABLE `Supplier` (
    `id` VARCHAR(191) NOT NULL,
    `code` VARCHAR(191) NULL,
    `name` VARCHAR(191) NOT NULL,
    `supplierType` VARCHAR(191) NOT NULL DEFAULT 'BOTH',
    `identityCode` VARCHAR(191) NULL,
    `contactName` VARCHAR(191) NULL,
    `phone` VARCHAR(191) NULL,
    `email` VARCHAR(191) NULL,
    `address` VARCHAR(191) NULL,
    `paymentTerms` VARCHAR(191) NULL,
    `preferredCurrency` ENUM('USD', 'CUP') NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `deletedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    UNIQUE INDEX `Supplier_code_key`(`code`),
    UNIQUE INDEX `Supplier_identityCode_key`(`identityCode`),
    INDEX `Supplier_supplierType_isActive_idx`(`supplierType`, `isActive`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `PurchaseOrder` ADD COLUMN `supplierId` VARCHAR(191) NULL;
CREATE INDEX `PurchaseOrder_supplierId_idx` ON `PurchaseOrder`(`supplierId`);
ALTER TABLE `PurchaseOrder` ADD CONSTRAINT `PurchaseOrder_supplierId_fkey` FOREIGN KEY (`supplierId`) REFERENCES `Supplier`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
