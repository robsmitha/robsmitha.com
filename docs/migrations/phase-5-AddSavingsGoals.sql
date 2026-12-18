SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
GO

BEGIN TRANSACTION;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107043705_AddSavingsGoals'
)
BEGIN
    CREATE TABLE [SavingsGoal] (
        [SavingsGoalId] int NOT NULL IDENTITY,
        [UserId] nvarchar(200) NOT NULL,
        [Name] nvarchar(100) NOT NULL,
        [Icon] nvarchar(64) NULL,
        [TargetAmount] decimal(18,2) NOT NULL,
        [DueDate] date NOT NULL,
        [CycleStart] date NOT NULL,
        [Cycle] nvarchar(16) NOT NULL,
        [CycleEnd] nvarchar(16) NOT NULL,
        [FundingMode] nvarchar(16) NOT NULL,
        [LinkedAccountId] int NULL,
        [StartingBalance] decimal(18,2) NOT NULL,
        [IsArchived] bit NOT NULL,
        [PastCyclesJson] nvarchar(max) NOT NULL,
        [TenantId] nvarchar(64) NOT NULL,
        [CreatedByUserId] nvarchar(max) NOT NULL,
        [CreatedAt] datetimeoffset NOT NULL,
        [ModifiedByUserId] nvarchar(max) NOT NULL,
        [ModifiedAt] datetimeoffset NOT NULL,
        [IsDeleted] bit NOT NULL,
        CONSTRAINT [PK_SavingsGoal] PRIMARY KEY ([SavingsGoalId]),
        CONSTRAINT [FK_SavingsGoal_FinancialAccount_LinkedAccountId] FOREIGN KEY ([LinkedAccountId]) REFERENCES [FinancialAccount] ([FinancialAccountId]) ON DELETE SET NULL
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107043705_AddSavingsGoals'
)
BEGIN
    CREATE TABLE [GoalContribution] (
        [GoalContributionId] int NOT NULL IDENTITY,
        [SavingsGoalId] int NOT NULL,
        [Date] date NOT NULL,
        [Amount] decimal(18,2) NOT NULL,
        [BankTransactionId] bigint NULL,
        [Source] nvarchar(16) NOT NULL,
        [Note] nvarchar(200) NULL,
        [TenantId] nvarchar(64) NOT NULL,
        CONSTRAINT [PK_GoalContribution] PRIMARY KEY ([GoalContributionId]),
        CONSTRAINT [FK_GoalContribution_SavingsGoal_SavingsGoalId] FOREIGN KEY ([SavingsGoalId]) REFERENCES [SavingsGoal] ([SavingsGoalId]) ON DELETE CASCADE
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107043705_AddSavingsGoals'
)
BEGIN
    EXEC(N'CREATE UNIQUE INDEX [IX_GoalContribution_BankTransactionId] ON [GoalContribution] ([BankTransactionId]) WHERE [BankTransactionId] IS NOT NULL');
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107043705_AddSavingsGoals'
)
BEGIN
    CREATE INDEX [IX_GoalContribution_SavingsGoalId] ON [GoalContribution] ([SavingsGoalId]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107043705_AddSavingsGoals'
)
BEGIN
    CREATE INDEX [IX_SavingsGoal_LinkedAccountId] ON [SavingsGoal] ([LinkedAccountId]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107043705_AddSavingsGoals'
)
BEGIN
    CREATE INDEX [IX_SavingsGoal_UserId] ON [SavingsGoal] ([UserId]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107043705_AddSavingsGoals'
)
BEGIN
    INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    VALUES (N'20261107043705_AddSavingsGoals', N'8.0.2');
END;
GO

COMMIT;
GO

