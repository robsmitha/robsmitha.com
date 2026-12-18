BEGIN TRANSACTION;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107041533_AddDebts'
)
BEGIN
    CREATE TABLE [Debt] (
        [DebtId] int NOT NULL IDENTITY,
        [UserId] nvarchar(200) NOT NULL,
        [FinancialAccountId] int NULL,
        [Source] nvarchar(16) NOT NULL,
        [Name] nvarchar(100) NOT NULL,
        [Balance] decimal(18,2) NOT NULL,
        [BalanceAsOf] date NULL,
        [Apr] decimal(6,3) NOT NULL,
        [MinimumPayment] decimal(18,2) NOT NULL,
        [DueDay] int NULL,
        [PromoApr] decimal(6,3) NULL,
        [PromoEndsOn] date NULL,
        [IsDeferredInterest] bit NOT NULL,
        [DetailsConfirmed] bit NOT NULL,
        [IsActive] bit NOT NULL,
        [TenantId] nvarchar(64) NOT NULL,
        [CreatedByUserId] nvarchar(max) NOT NULL,
        [CreatedAt] datetimeoffset NOT NULL,
        [ModifiedByUserId] nvarchar(max) NOT NULL,
        [ModifiedAt] datetimeoffset NOT NULL,
        [IsDeleted] bit NOT NULL,
        CONSTRAINT [PK_Debt] PRIMARY KEY ([DebtId]),
        CONSTRAINT [FK_Debt_FinancialAccount_FinancialAccountId] FOREIGN KEY ([FinancialAccountId]) REFERENCES [FinancialAccount] ([FinancialAccountId]) ON DELETE SET NULL
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107041533_AddDebts'
)
BEGIN
    CREATE TABLE [DebtPlan] (
        [DebtPlanId] int NOT NULL IDENTITY,
        [UserId] nvarchar(200) NOT NULL,
        [MonthlyAmount] decimal(18,2) NOT NULL,
        [Strategy] nvarchar(16) NOT NULL,
        [CustomOrderJson] nvarchar(max) NULL,
        [StartDate] date NOT NULL,
        [BaselineJson] nvarchar(max) NOT NULL,
        [TenantId] nvarchar(64) NOT NULL,
        [CreatedByUserId] nvarchar(max) NOT NULL,
        [CreatedAt] datetimeoffset NOT NULL,
        [ModifiedByUserId] nvarchar(max) NOT NULL,
        [ModifiedAt] datetimeoffset NOT NULL,
        [IsDeleted] bit NOT NULL,
        CONSTRAINT [PK_DebtPlan] PRIMARY KEY ([DebtPlanId])
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107041533_AddDebts'
)
BEGIN
    CREATE INDEX [IX_Debt_FinancialAccountId] ON [Debt] ([FinancialAccountId]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107041533_AddDebts'
)
BEGIN
    CREATE INDEX [IX_Debt_UserId_FinancialAccountId] ON [Debt] ([UserId], [FinancialAccountId]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107041533_AddDebts'
)
BEGIN
    CREATE UNIQUE INDEX [IX_DebtPlan_UserId] ON [DebtPlan] ([UserId]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107041533_AddDebts'
)
BEGIN
    INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    VALUES (N'20261107041533_AddDebts', N'8.0.2');
END;
GO

COMMIT;
GO

