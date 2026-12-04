CREATE TABLE `ApprovalRequest` (
    `id` VARCHAR(191) NOT NULL,
    `approvalFlowId` VARCHAR(191) NOT NULL,
    `targetEntity` VARCHAR(191) NOT NULL,
    `targetId` VARCHAR(191) NOT NULL,
    `requestedBy` VARCHAR(191) NOT NULL,
    `status` ENUM('PENDING', 'APPROVED', 'REJECTED', 'CANCELED') NOT NULL DEFAULT 'PENDING',
    `currentLevel` INTEGER NOT NULL DEFAULT 1,
    `requestNote` TEXT NULL,
    `completedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    INDEX `ApprovalRequest_targetEntity_targetId_status_idx`(`targetEntity`, `targetId`, `status`),
    INDEX `ApprovalRequest_status_createdAt_idx`(`status`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `ApprovalDecision` (
    `id` VARCHAR(191) NOT NULL,
    `approvalRequestId` VARCHAR(191) NOT NULL,
    `levelOrder` INTEGER NOT NULL,
    `decision` ENUM('APPROVED', 'REJECTED') NOT NULL,
    `decidedBy` VARCHAR(191) NOT NULL,
    `notes` TEXT NULL,
    `decidedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    UNIQUE INDEX `ApprovalDecision_approvalRequestId_levelOrder_key`(`approvalRequestId`, `levelOrder`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `ExternalPortalUser` ADD COLUMN `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3);
CREATE INDEX `ExternalPortalUser_clientId_isActive_idx` ON `ExternalPortalUser`(`clientId`, `isActive`);

ALTER TABLE `ApprovalRequest` ADD CONSTRAINT `ApprovalRequest_approvalFlowId_fkey` FOREIGN KEY (`approvalFlowId`) REFERENCES `ApprovalFlow`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `ApprovalDecision` ADD CONSTRAINT `ApprovalDecision_approvalRequestId_fkey` FOREIGN KEY (`approvalRequestId`) REFERENCES `ApprovalRequest`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
