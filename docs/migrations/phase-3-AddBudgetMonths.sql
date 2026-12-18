BEGIN TRANSACTION;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107034436_AddBudgetMonths'
)
BEGIN
    CREATE TABLE [BudgetMonth] (
        [BudgetMonthId] int NOT NULL IDENTITY,
        [UserId] nvarchar(200) NOT NULL,
        [Year] int NOT NULL,
        [Month] int NOT NULL,
        [IncomeOverride] decimal(18,2) NULL,
        [TenantId] nvarchar(64) NOT NULL,
        [CreatedByUserId] nvarchar(max) NOT NULL,
        [CreatedAt] datetimeoffset NOT NULL,
        [ModifiedByUserId] nvarchar(max) NOT NULL,
        [ModifiedAt] datetimeoffset NOT NULL,
        [IsDeleted] bit NOT NULL,
        CONSTRAINT [PK_BudgetMonth] PRIMARY KEY ([BudgetMonthId])
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107034436_AddBudgetMonths'
)
BEGIN
    CREATE TABLE [IncomeStream] (
        [IncomeStreamId] int NOT NULL IDENTITY,
        [UserId] nvarchar(200) NOT NULL,
        [Name] nvarchar(100) NOT NULL,
        [MerchantKey] nvarchar(200) NOT NULL,
        [Frequency] nvarchar(16) NOT NULL,
        [AnchorDate] date NOT NULL,
        [ExpectedAmount] decimal(18,2) NOT NULL,
        [IsActive] bit NOT NULL,
        [TenantId] nvarchar(64) NOT NULL,
        [CreatedByUserId] nvarchar(max) NOT NULL,
        [CreatedAt] datetimeoffset NOT NULL,
        [ModifiedByUserId] nvarchar(max) NOT NULL,
        [ModifiedAt] datetimeoffset NOT NULL,
        [IsDeleted] bit NOT NULL,
        CONSTRAINT [PK_IncomeStream] PRIMARY KEY ([IncomeStreamId])
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107034436_AddBudgetMonths'
)
BEGIN
    CREATE TABLE [NotificationSettings] (
        [NotificationSettingsId] int NOT NULL IDENTITY,
        [UserId] nvarchar(200) NOT NULL,
        [EmailEnabled] bit NOT NULL,
        [BankAlerts] bit NOT NULL,
        [BudgetAlerts] bit NOT NULL,
        [GoalAlerts] bit NOT NULL,
        [TenantId] nvarchar(64) NOT NULL,
        [CreatedByUserId] nvarchar(max) NOT NULL,
        [CreatedAt] datetimeoffset NOT NULL,
        [ModifiedByUserId] nvarchar(max) NOT NULL,
        [ModifiedAt] datetimeoffset NOT NULL,
        [IsDeleted] bit NOT NULL,
        CONSTRAINT [PK_NotificationSettings] PRIMARY KEY ([NotificationSettingsId])
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107034436_AddBudgetMonths'
)
BEGIN
    CREATE TABLE [BudgetTarget] (
        [BudgetTargetId] int NOT NULL IDENTITY,
        [BudgetMonthId] int NOT NULL,
        [CategoryId] int NOT NULL,
        [Amount] decimal(18,2) NOT NULL,
        [Rollover] bit NOT NULL,
        [TenantId] nvarchar(64) NOT NULL,
        CONSTRAINT [PK_BudgetTarget] PRIMARY KEY ([BudgetTargetId]),
        CONSTRAINT [FK_BudgetTarget_BudgetMonth_BudgetMonthId] FOREIGN KEY ([BudgetMonthId]) REFERENCES [BudgetMonth] ([BudgetMonthId]) ON DELETE CASCADE,
        CONSTRAINT [FK_BudgetTarget_FinancialCategory_CategoryId] FOREIGN KEY ([CategoryId]) REFERENCES [FinancialCategory] ([FinancialCategoryId]) ON DELETE CASCADE
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107034436_AddBudgetMonths'
)
BEGIN
    CREATE UNIQUE INDEX [IX_BudgetMonth_UserId_Year_Month] ON [BudgetMonth] ([UserId], [Year], [Month]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107034436_AddBudgetMonths'
)
BEGIN
    CREATE UNIQUE INDEX [IX_BudgetTarget_BudgetMonthId_CategoryId] ON [BudgetTarget] ([BudgetMonthId], [CategoryId]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107034436_AddBudgetMonths'
)
BEGIN
    CREATE INDEX [IX_BudgetTarget_CategoryId] ON [BudgetTarget] ([CategoryId]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107034436_AddBudgetMonths'
)
BEGIN
    CREATE INDEX [IX_IncomeStream_UserId] ON [IncomeStream] ([UserId]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107034436_AddBudgetMonths'
)
BEGIN
    CREATE UNIQUE INDEX [IX_NotificationSettings_UserId] ON [NotificationSettings] ([UserId]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107034436_AddBudgetMonths'
)
BEGIN
    INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    VALUES (N'20261107034436_AddBudgetMonths', N'8.0.2');
END;
GO

COMMIT;
GO

