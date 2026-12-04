CREATE TABLE `ExportBatch` (
    `id` VARCHAR(191) NOT NULL,
    `type` VARCHAR(191) NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'GENERATED',
    `format` VARCHAR(191) NOT NULL,
    `filename` VARCHAR(191) NOT NULL,
    `rowCount` INTEGER NOT NULL DEFAULT 0,
    `periodFrom` DATE NULL,
    `periodTo` DATE NULL,
    `fileHash` VARCHAR(191) NULL,
    `notes` TEXT NULL,
    `createdById` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    INDEX `ExportBatch_type_createdAt_idx`(`type`, `createdAt`),
    INDEX `ExportBatch_status_createdAt_idx`(`status`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `ExportBatchItem` (
    `id` VARCHAR(191) NOT NULL,
    `batchId` VARCHAR(191) NOT NULL,
    `entityType` VARCHAR(191) NOT NULL,
    `entityId` VARCHAR(191) NOT NULL,
    `externalKey` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    INDEX `ExportBatchItem_entityType_entityId_idx`(`entityType`, `entityId`),
    INDEX `ExportBatchItem_batchId_idx`(`batchId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `ExportBatch` ADD CONSTRAINT `ExportBatch_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `ExportBatchItem` ADD CONSTRAINT `ExportBatchItem_batchId_fkey` FOREIGN KEY (`batchId`) REFERENCES `ExportBatch`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
