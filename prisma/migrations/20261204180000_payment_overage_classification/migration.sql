ALTER TABLE `ReceivablePayment`
    ADD COLUMN `appliedAmount` DECIMAL(14, 4) NOT NULL DEFAULT 0,
    ADD COLUMN `overageAmount` DECIMAL(14, 4) NOT NULL DEFAULT 0,
    ADD COLUMN `overageType` VARCHAR(191) NULL;

UPDATE `ReceivablePayment` SET `appliedAmount` = `amount` WHERE `appliedAmount` = 0;
