SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
GO

BEGIN TRANSACTION;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107054700_DedupeTransactionsAndSyncLease'
)
BEGIN
    DROP INDEX [IX_BankTransaction_PlaidTransactionId] ON [BankTransaction];
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107054700_DedupeTransactionsAndSyncLease'
)
BEGIN
    CREATE TABLE [SyncLease] (
        [InstitutionAccessItemId] int NOT NULL,
        [LeasedUntil] datetimeoffset NOT NULL,
        [Holder] uniqueidentifier NOT NULL,
        [TenantId] nvarchar(64) NOT NULL,
        CONSTRAINT [PK_SyncLease] PRIMARY KEY ([InstitutionAccessItemId]),
        CONSTRAINT [FK_SyncLease_InstitutionAccessItem_InstitutionAccessItemId] FOREIGN KEY ([InstitutionAccessItemId]) REFERENCES [InstitutionAccessItem] ([InstitutionAccessItemId]) ON DELETE CASCADE
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107054700_DedupeTransactionsAndSyncLease'
)
BEGIN
    IF OBJECT_ID('tempdb..#dupes') IS NOT NULL DROP TABLE #dupes;
    SELECT r.BankTransactionId, r.PlaidTransactionId, r.rn
    INTO #dupes
    FROM (
        SELECT t.BankTransactionId, t.PlaidTransactionId,
               COUNT(*) OVER (PARTITION BY t.PlaidTransactionId) AS copies,
               ROW_NUMBER() OVER (PARTITION BY t.PlaidTransactionId ORDER BY
                   CASE WHEN t.CategorySource = 'User' OR t.TreatmentSource = 'User' OR t.Notes IS NOT NULL
                          OR EXISTS (SELECT 1 FROM TransactionSplit s WHERE s.BankTransactionId = t.BankTransactionId)
                          OR EXISTS (SELECT 1 FROM GoalContribution g WHERE g.BankTransactionId = t.BankTransactionId)
                        THEN 0 ELSE 1 END,
                   t.BankTransactionId) AS rn
        FROM BankTransaction t
    ) r
    WHERE r.copies > 1;
    UPDATE g SET BankTransactionId = k.BankTransactionId
    FROM GoalContribution g
    JOIN #dupes l ON l.BankTransactionId = g.BankTransactionId AND l.rn > 1
    JOIN #dupes k ON k.PlaidTransactionId = l.PlaidTransactionId AND k.rn = 1
    WHERE NOT EXISTS (SELECT 1 FROM GoalContribution x WHERE x.BankTransactionId = k.BankTransactionId)
      AND g.GoalContributionId = (
          SELECT MIN(g2.GoalContributionId)
          FROM GoalContribution g2
          JOIN #dupes l2 ON l2.BankTransactionId = g2.BankTransactionId AND l2.rn > 1
          WHERE l2.PlaidTransactionId = l.PlaidTransactionId);
    DELETE g FROM GoalContribution g JOIN #dupes l ON l.BankTransactionId = g.BankTransactionId AND l.rn > 1;
    DELETE t FROM BankTransaction t JOIN #dupes l ON l.BankTransactionId = t.BankTransactionId AND l.rn > 1;
    DROP TABLE #dupes;
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107054700_DedupeTransactionsAndSyncLease'
)
BEGIN
    CREATE UNIQUE INDEX [IX_BankTransaction_PlaidTransactionId] ON [BankTransaction] ([PlaidTransactionId]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107054700_DedupeTransactionsAndSyncLease'
)
BEGIN
    INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    VALUES (N'20261107054700_DedupeTransactionsAndSyncLease', N'8.0.2');
END;
GO

COMMIT;
GO

