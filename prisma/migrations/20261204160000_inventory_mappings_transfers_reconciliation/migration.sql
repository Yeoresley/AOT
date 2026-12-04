-- Product and warehouse identity across AOT, Versat and TKC.
ALTER TABLE `Warehouse`
    ADD COLUMN `versatCode` VARCHAR(191) NULL,
    ADD COLUMN `tkcCode` VARCHAR(191) NULL;

ALTER TABLE `InventoryItem`
    ADD COLUMN `tkcCode` VARCHAR(191) NULL,
    ADD COLUMN `versatCode` VARCHAR(191) NULL;

ALTER TABLE `InventoryMovement`
    ADD COLUMN `reason` VARCHAR(191) NULL,
    ADD COLUMN `transferId` VARCHAR(191) NULL;

CREATE UNIQUE INDEX `Warehouse_versatCode_key` ON `Warehouse`(`versatCode`);
CREATE UNIQUE INDEX `Warehouse_tkcCode_key` ON `Warehouse`(`tkcCode`);
CREATE UNIQUE INDEX `InventoryItem_tkcCode_key` ON `InventoryItem`(`tkcCode`);
CREATE UNIQUE INDEX `InventoryItem_versatCode_key` ON `InventoryItem`(`versatCode`);
CREATE INDEX `InventoryMovement_transferId_idx` ON `InventoryMovement`(`transferId`);

CREATE TABLE `InventoryTransfer` (
    `id` VARCHAR(191) NOT NULL,
    `transferNumber` VARCHAR(191) NOT NULL,
    `inventoryItemId` VARCHAR(191) NOT NULL,
    `fromWarehouseId` VARCHAR(191) NOT NULL,
    `toWarehouseId` VARCHAR(191) NOT NULL,
    `quantity` DECIMAL(14, 3) NOT NULL,
    `unitCostUsd` DECIMAL(14, 4) NOT NULL,
    `unitCostCup` DECIMAL(14, 4) NOT NULL,
    `reference` VARCHAR(191) NULL,
    `notes` VARCHAR(191) NULL,
    `createdById` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    UNIQUE INDEX `InventoryTransfer_transferNumber_key`(`transferNumber`),
    INDEX `InventoryTransfer_inventoryItemId_createdAt_idx`(`inventoryItemId`, `createdAt`),
    INDEX `InventoryTransfer_fromWarehouseId_toWarehouseId_createdAt_idx`(`fromWarehouseId`, `toWarehouseId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `InventoryReconciliation` (
    `id` VARCHAR(191) NOT NULL,
    `sourceSystem` VARCHAR(191) NOT NULL,
    `periodFrom` DATE NOT NULL,
    `periodTo` DATE NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'DRAFT',
    `notes` VARCHAR(191) NULL,
    `createdById` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    INDEX `InventoryReconciliation_sourceSystem_periodFrom_periodTo_idx`(`sourceSystem`, `periodFrom`, `periodTo`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `InventoryReconciliationLine` (
    `id` VARCHAR(191) NOT NULL,
    `reconciliationId` VARCHAR(191) NOT NULL,
    `inventoryItemId` VARCHAR(191) NOT NULL,
    `warehouseId` VARCHAR(191) NOT NULL,
    `externalCode` VARCHAR(191) NULL,
    `externalQuantity` DECIMAL(14, 3) NOT NULL,
    `aotQuantity` DECIMAL(14, 3) NOT NULL,
    `difference` DECIMAL(14, 3) NOT NULL,
    `note` VARCHAR(191) NULL,
    INDEX `InventoryReconciliationLine_reconciliationId_idx`(`reconciliationId`),
    INDEX `InventoryReconciliationLine_inventoryItemId_warehouseId_idx`(`inventoryItemId`, `warehouseId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `InventoryMovement`
    ADD CONSTRAINT `InventoryMovement_transferId_fkey` FOREIGN KEY (`transferId`) REFERENCES `InventoryTransfer`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `InventoryTransfer`
    ADD CONSTRAINT `InventoryTransfer_inventoryItemId_fkey` FOREIGN KEY (`inventoryItemId`) REFERENCES `InventoryItem`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT `InventoryTransfer_fromWarehouseId_fkey` FOREIGN KEY (`fromWarehouseId`) REFERENCES `Warehouse`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT `InventoryTransfer_toWarehouseId_fkey` FOREIGN KEY (`toWarehouseId`) REFERENCES `Warehouse`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE `InventoryReconciliationLine`
    ADD CONSTRAINT `InventoryReconciliationLine_reconciliationId_fkey` FOREIGN KEY (`reconciliationId`) REFERENCES `InventoryReconciliation`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
    ADD CONSTRAINT `InventoryReconciliationLine_inventoryItemId_fkey` FOREIGN KEY (`inventoryItemId`) REFERENCES `InventoryItem`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT `InventoryReconciliationLine_warehouseId_fkey` FOREIGN KEY (`warehouseId`) REFERENCES `Warehouse`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
