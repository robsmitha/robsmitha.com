BEGIN TRANSACTION;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107030139_AddCategoriesAndRules'
)
BEGIN
    DECLARE @var0 sysname;
    SELECT @var0 = [d].[name]
    FROM [sys].[default_constraints] [d]
    INNER JOIN [sys].[columns] [c] ON [d].[parent_column_id] = [c].[column_id] AND [d].[parent_object_id] = [c].[object_id]
    WHERE ([d].[parent_object_id] = OBJECT_ID(N'[FinancialCategory]') AND [c].[name] = N'Name');
    IF @var0 IS NOT NULL EXEC(N'ALTER TABLE [FinancialCategory] DROP CONSTRAINT [' + @var0 + '];');
    ALTER TABLE [FinancialCategory] ALTER COLUMN [Name] nvarchar(100) NOT NULL;
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107030139_AddCategoriesAndRules'
)
BEGIN
    ALTER TABLE [FinancialCategory] ADD [Group] nvarchar(16) NOT NULL DEFAULT N'Flexible';
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107030139_AddCategoriesAndRules'
)
BEGIN
    ALTER TABLE [FinancialCategory] ADD [Icon] nvarchar(60) NULL;
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107030139_AddCategoriesAndRules'
)
BEGIN
    ALTER TABLE [FinancialCategory] ADD [IsArchived] bit NOT NULL DEFAULT CAST(0 AS bit);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107030139_AddCategoriesAndRules'
)
BEGIN
    ALTER TABLE [FinancialCategory] ADD [SortOrder] int NOT NULL DEFAULT 0;
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107030139_AddCategoriesAndRules'
)
BEGIN
    ALTER TABLE [FinancialCategory] ADD [SystemKey] nvarchar(40) NULL;
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107030139_AddCategoriesAndRules'
)
BEGIN
    ALTER TABLE [FinancialCategory] ADD [TenantId] nvarchar(64) NOT NULL DEFAULT N'';
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107030139_AddCategoriesAndRules'
)
BEGIN
    ALTER TABLE [FinancialCategory] ADD [UserId] nvarchar(200) NOT NULL DEFAULT N'';
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107030139_AddCategoriesAndRules'
)
BEGIN
    -- A category used by budgets belongs to the person whose budgets use it most
    SELECT x.FinancialCategoryId, x.UserId, x.TenantId,
           ROW_NUMBER() OVER (PARTITION BY x.FinancialCategoryId ORDER BY COUNT(*) DESC, x.UserId, x.TenantId) AS Rn
    INTO #CategoryOwners
    FROM (
        SELECT bc.FinancialCategoryId, b.UserId, b.TenantId FROM BudgetCategory bc JOIN Budget b ON b.BudgetId = bc.BudgetId
        UNION ALL
        SELECT tc.FinancialCategoryId, b.UserId, b.TenantId FROM TransactionCategory tc JOIN Budget b ON b.BudgetId = tc.BudgetId
    ) x
    GROUP BY x.FinancialCategoryId, x.UserId, x.TenantId;
    UPDATE c SET c.UserId = o.UserId, c.TenantId = o.TenantId
    FROM FinancialCategory c JOIN #CategoryOwners o ON o.FinancialCategoryId = c.FinancialCategoryId AND o.Rn = 1;
    -- Anyone else who used it gets their own copy, and their budget lines and tags point at the copy
    CREATE TABLE #CategoryCopies (OldId int, UserId nvarchar(200), TenantId nvarchar(64), NewId int);
    MERGE FinancialCategory AS target
    USING (SELECT c.FinancialCategoryId, c.Name, c.CreatedByUserId, c.CreatedAt, c.ModifiedByUserId, c.ModifiedAt,
                  o.UserId AS OwnerUserId, o.TenantId AS OwnerTenantId
           FROM FinancialCategory c JOIN #CategoryOwners o ON o.FinancialCategoryId = c.FinancialCategoryId AND o.Rn > 1) AS source
    ON 1 = 0
    WHEN NOT MATCHED THEN
        INSERT (Name, UserId, TenantId, [Group], IsArchived, SortOrder, IsDeleted, CreatedByUserId, CreatedAt, ModifiedByUserId, ModifiedAt)
        VALUES (source.Name, source.OwnerUserId, source.OwnerTenantId, 'Flexible', 0, 0, 0, source.CreatedByUserId, source.CreatedAt, source.ModifiedByUserId, source.ModifiedAt)
    OUTPUT source.FinancialCategoryId, source.OwnerUserId, source.OwnerTenantId, inserted.FinancialCategoryId INTO #CategoryCopies;
    UPDATE bc SET bc.FinancialCategoryId = m.NewId
    FROM BudgetCategory bc JOIN Budget b ON b.BudgetId = bc.BudgetId
    JOIN #CategoryCopies m ON m.OldId = bc.FinancialCategoryId AND m.UserId = b.UserId AND m.TenantId = b.TenantId;
    UPDATE tc SET tc.FinancialCategoryId = m.NewId
    FROM TransactionCategory tc JOIN Budget b ON b.BudgetId = tc.BudgetId
    JOIN #CategoryCopies m ON m.OldId = tc.FinancialCategoryId AND m.UserId = b.UserId AND m.TenantId = b.TenantId;
    -- Categories no budget used: a copy for everyone who has linked a bank, then the unowned originals go
    INSERT INTO FinancialCategory (Name, UserId, TenantId, [Group], IsArchived, SortOrder, IsDeleted, CreatedByUserId, CreatedAt, ModifiedByUserId, ModifiedAt)
    SELECT c.Name, u.ExternalUserId, u.TenantId, 'Flexible', 0, 0, 0, c.CreatedByUserId, c.CreatedAt, c.ModifiedByUserId, c.ModifiedAt
    FROM FinancialCategory c
    CROSS JOIN (SELECT DISTINCT us.ExternalUserId, us.TenantId
                FROM [User] us JOIN InstitutionAccessItemUser iu ON iu.UserId = us.UserId) u
    WHERE c.UserId = '';
    DELETE FROM FinancialCategory WHERE UserId = '';
    DROP TABLE #CategoryOwners;
    DROP TABLE #CategoryCopies;
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107030139_AddCategoriesAndRules'
)
BEGIN
    ALTER TABLE [BankTransaction] ADD [CategoryId] int NULL;
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107030139_AddCategoriesAndRules'
)
BEGIN
    ALTER TABLE [BankTransaction] ADD [CategorySource] nvarchar(8) NOT NULL DEFAULT N'Auto';
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107030139_AddCategoriesAndRules'
)
BEGIN
    ALTER TABLE [BankTransaction] ADD [ClassifiedAt] datetimeoffset NULL;
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107030139_AddCategoriesAndRules'
)
BEGIN
    ALTER TABLE [BankTransaction] ADD [MerchantKey] nvarchar(200) NOT NULL DEFAULT N'';
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107030139_AddCategoriesAndRules'
)
BEGIN
    ALTER TABLE [BankTransaction] ADD [Notes] nvarchar(1000) NULL;
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107030139_AddCategoriesAndRules'
)
BEGIN
    ALTER TABLE [BankTransaction] ADD [Treatment] nvarchar(16) NOT NULL DEFAULT N'Spending';
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107030139_AddCategoriesAndRules'
)
BEGIN
    ALTER TABLE [BankTransaction] ADD [TreatmentSource] nvarchar(8) NOT NULL DEFAULT N'Auto';
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107030139_AddCategoriesAndRules'
)
BEGIN
    CREATE TABLE [CategoryRule] (
        [CategoryRuleId] int NOT NULL IDENTITY,
        [UserId] nvarchar(200) NOT NULL,
        [Field] nvarchar(20) NOT NULL,
        [Match] nvarchar(10) NOT NULL,
        [Value] nvarchar(200) NOT NULL,
        [Direction] nvarchar(10) NOT NULL,
        [SetCategoryId] int NULL,
        [SetTreatment] nvarchar(16) NULL,
        [Priority] int NOT NULL,
        [TenantId] nvarchar(64) NOT NULL,
        [CreatedByUserId] nvarchar(max) NOT NULL,
        [CreatedAt] datetimeoffset NOT NULL,
        [ModifiedByUserId] nvarchar(max) NOT NULL,
        [ModifiedAt] datetimeoffset NOT NULL,
        [IsDeleted] bit NOT NULL,
        CONSTRAINT [PK_CategoryRule] PRIMARY KEY ([CategoryRuleId]),
        CONSTRAINT [FK_CategoryRule_FinancialCategory_SetCategoryId] FOREIGN KEY ([SetCategoryId]) REFERENCES [FinancialCategory] ([FinancialCategoryId]) ON DELETE SET NULL
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107030139_AddCategoriesAndRules'
)
BEGIN
    CREATE TABLE [TransactionSplit] (
        [TransactionSplitId] bigint NOT NULL IDENTITY,
        [BankTransactionId] bigint NOT NULL,
        [CategoryId] int NULL,
        [Amount] decimal(18,2) NOT NULL,
        [Notes] nvarchar(500) NULL,
        [TenantId] nvarchar(64) NOT NULL,
        CONSTRAINT [PK_TransactionSplit] PRIMARY KEY ([TransactionSplitId]),
        CONSTRAINT [FK_TransactionSplit_BankTransaction_BankTransactionId] FOREIGN KEY ([BankTransactionId]) REFERENCES [BankTransaction] ([BankTransactionId]) ON DELETE CASCADE,
        CONSTRAINT [FK_TransactionSplit_FinancialCategory_CategoryId] FOREIGN KEY ([CategoryId]) REFERENCES [FinancialCategory] ([FinancialCategoryId])
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107030139_AddCategoriesAndRules'
)
BEGIN
    CREATE INDEX [IX_FinancialCategory_UserId_SystemKey] ON [FinancialCategory] ([UserId], [SystemKey]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107030139_AddCategoriesAndRules'
)
BEGIN
    CREATE INDEX [IX_BankTransaction_CategoryId] ON [BankTransaction] ([CategoryId]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107030139_AddCategoriesAndRules'
)
BEGIN
    CREATE INDEX [IX_CategoryRule_SetCategoryId] ON [CategoryRule] ([SetCategoryId]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107030139_AddCategoriesAndRules'
)
BEGIN
    CREATE INDEX [IX_CategoryRule_UserId] ON [CategoryRule] ([UserId]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107030139_AddCategoriesAndRules'
)
BEGIN
    CREATE INDEX [IX_TransactionSplit_BankTransactionId] ON [TransactionSplit] ([BankTransactionId]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107030139_AddCategoriesAndRules'
)
BEGIN
    CREATE INDEX [IX_TransactionSplit_CategoryId] ON [TransactionSplit] ([CategoryId]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107030139_AddCategoriesAndRules'
)
BEGIN
    ALTER TABLE [BankTransaction] ADD CONSTRAINT [FK_BankTransaction_FinancialCategory_CategoryId] FOREIGN KEY ([CategoryId]) REFERENCES [FinancialCategory] ([FinancialCategoryId]) ON DELETE SET NULL;
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107030139_AddCategoriesAndRules'
)
BEGIN
    INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    VALUES (N'20261107030139_AddCategoriesAndRules', N'8.0.2');
END;
GO

COMMIT;
GO

