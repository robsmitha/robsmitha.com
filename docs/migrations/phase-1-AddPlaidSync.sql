BEGIN TRANSACTION;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107015830_AddPlaidSync'
)
BEGIN
    DECLARE @var0 sysname;
    SELECT @var0 = [d].[name]
    FROM [sys].[default_constraints] [d]
    INNER JOIN [sys].[columns] [c] ON [d].[parent_column_id] = [c].[column_id] AND [d].[parent_object_id] = [c].[object_id]
    WHERE ([d].[parent_object_id] = OBJECT_ID(N'[InstitutionAccessItem]') AND [c].[name] = N'ItemId');
    IF @var0 IS NOT NULL EXEC(N'ALTER TABLE [InstitutionAccessItem] DROP CONSTRAINT [' + @var0 + '];');
    ALTER TABLE [InstitutionAccessItem] ALTER COLUMN [ItemId] nvarchar(450) NOT NULL;
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107015830_AddPlaidSync'
)
BEGIN
    DECLARE @var1 sysname;
    SELECT @var1 = [d].[name]
    FROM [sys].[default_constraints] [d]
    INNER JOIN [sys].[columns] [c] ON [d].[parent_column_id] = [c].[column_id] AND [d].[parent_object_id] = [c].[object_id]
    WHERE ([d].[parent_object_id] = OBJECT_ID(N'[InstitutionAccessItem]') AND [c].[name] = N'AccessToken');
    IF @var1 IS NOT NULL EXEC(N'ALTER TABLE [InstitutionAccessItem] DROP CONSTRAINT [' + @var1 + '];');
    ALTER TABLE [InstitutionAccessItem] ALTER COLUMN [AccessToken] nvarchar(max) NULL;
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107015830_AddPlaidSync'
)
BEGIN
    ALTER TABLE [InstitutionAccessItem] ADD [AccessTokenCiphertext] nvarchar(1000) NULL;
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107015830_AddPlaidSync'
)
BEGIN
    ALTER TABLE [InstitutionAccessItem] ADD [ConsentExpiresAt] datetimeoffset NULL;
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107015830_AddPlaidSync'
)
BEGIN
    ALTER TABLE [InstitutionAccessItem] ADD [ErrorCode] nvarchar(100) NULL;
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107015830_AddPlaidSync'
)
BEGIN
    ALTER TABLE [InstitutionAccessItem] ADD [InstitutionColor] nvarchar(7) NULL;
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107015830_AddPlaidSync'
)
BEGIN
    ALTER TABLE [InstitutionAccessItem] ADD [InstitutionLogo] nvarchar(max) NULL;
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107015830_AddPlaidSync'
)
BEGIN
    ALTER TABLE [InstitutionAccessItem] ADD [InstitutionName] nvarchar(200) NULL;
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107015830_AddPlaidSync'
)
BEGIN
    ALTER TABLE [InstitutionAccessItem] ADD [LastSyncRequestedAt] datetimeoffset NULL;
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107015830_AddPlaidSync'
)
BEGIN
    ALTER TABLE [InstitutionAccessItem] ADD [LastSyncedAt] datetimeoffset NULL;
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107015830_AddPlaidSync'
)
BEGIN
    ALTER TABLE [InstitutionAccessItem] ADD [NewAccountsAvailable] bit NOT NULL DEFAULT CAST(0 AS bit);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107015830_AddPlaidSync'
)
BEGIN
    ALTER TABLE [InstitutionAccessItem] ADD [RemovedAt] datetimeoffset NULL;
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107015830_AddPlaidSync'
)
BEGIN
    ALTER TABLE [InstitutionAccessItem] ADD [Status] nvarchar(24) NOT NULL DEFAULT N'Healthy';
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107015830_AddPlaidSync'
)
BEGIN
    ALTER TABLE [InstitutionAccessItem] ADD [TransactionsCursor] nvarchar(max) NULL;
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107015830_AddPlaidSync'
)
BEGIN
    ALTER TABLE [InstitutionAccessItem] ADD [WebhookUrl] nvarchar(500) NULL;
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107015830_AddPlaidSync'
)
BEGIN
    CREATE TABLE [FinancialAccount] (
        [FinancialAccountId] int NOT NULL IDENTITY,
        [InstitutionAccessItemId] int NOT NULL,
        [PlaidAccountId] nvarchar(200) NOT NULL,
        [Name] nvarchar(200) NOT NULL,
        [OfficialName] nvarchar(200) NULL,
        [Mask] nvarchar(10) NULL,
        [Type] nvarchar(40) NOT NULL,
        [Subtype] nvarchar(60) NULL,
        [CurrentBalance] decimal(18,2) NULL,
        [AvailableBalance] decimal(18,2) NULL,
        [CreditLimit] decimal(18,2) NULL,
        [IsoCurrencyCode] nvarchar(10) NULL,
        [BalanceAsOf] datetimeoffset NULL,
        [BudgetRole] nvarchar(16) NOT NULL,
        [TenantId] nvarchar(64) NOT NULL,
        [CreatedByUserId] nvarchar(max) NOT NULL,
        [CreatedAt] datetimeoffset NOT NULL,
        [ModifiedByUserId] nvarchar(max) NOT NULL,
        [ModifiedAt] datetimeoffset NOT NULL,
        [IsDeleted] bit NOT NULL,
        CONSTRAINT [PK_FinancialAccount] PRIMARY KEY ([FinancialAccountId]),
        CONSTRAINT [FK_FinancialAccount_InstitutionAccessItem_InstitutionAccessItemId] FOREIGN KEY ([InstitutionAccessItemId]) REFERENCES [InstitutionAccessItem] ([InstitutionAccessItemId]) ON DELETE CASCADE
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107015830_AddPlaidSync'
)
BEGIN
    CREATE TABLE [PlaidWebhookEvent] (
        [PlaidWebhookEventId] bigint NOT NULL IDENTITY,
        [BodySha256] nvarchar(64) NOT NULL,
        [WebhookType] nvarchar(50) NOT NULL,
        [WebhookCode] nvarchar(50) NOT NULL,
        [ItemId] nvarchar(200) NULL,
        [PayloadJson] nvarchar(max) NOT NULL,
        [ReceivedAt] datetimeoffset NOT NULL,
        [ProcessedAt] datetimeoffset NULL,
        [Error] nvarchar(500) NULL,
        [TenantId] nvarchar(64) NOT NULL,
        CONSTRAINT [PK_PlaidWebhookEvent] PRIMARY KEY ([PlaidWebhookEventId])
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107015830_AddPlaidSync'
)
BEGIN
    CREATE TABLE [SyncRun] (
        [SyncRunId] bigint NOT NULL IDENTITY,
        [InstitutionAccessItemId] int NOT NULL,
        [Trigger] nvarchar(16) NOT NULL,
        [StartedAt] datetimeoffset NOT NULL,
        [FinishedAt] datetimeoffset NULL,
        [Added] int NOT NULL,
        [Modified] int NOT NULL,
        [Removed] int NOT NULL,
        [ErrorCode] nvarchar(100) NULL,
        [TenantId] nvarchar(64) NOT NULL,
        CONSTRAINT [PK_SyncRun] PRIMARY KEY ([SyncRunId]),
        CONSTRAINT [FK_SyncRun_InstitutionAccessItem_InstitutionAccessItemId] FOREIGN KEY ([InstitutionAccessItemId]) REFERENCES [InstitutionAccessItem] ([InstitutionAccessItemId]) ON DELETE CASCADE
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107015830_AddPlaidSync'
)
BEGIN
    CREATE TABLE [BankTransaction] (
        [BankTransactionId] bigint NOT NULL IDENTITY,
        [FinancialAccountId] int NOT NULL,
        [PlaidTransactionId] nvarchar(200) NOT NULL,
        [PendingTransactionId] nvarchar(200) NULL,
        [Amount] decimal(18,2) NOT NULL,
        [Date] date NOT NULL,
        [AuthorizedDate] date NULL,
        [BudgetDate] date NOT NULL,
        [Name] nvarchar(500) NOT NULL,
        [MerchantName] nvarchar(200) NULL,
        [MerchantEntityId] nvarchar(100) NULL,
        [PfcPrimary] nvarchar(100) NULL,
        [PfcDetailed] nvarchar(100) NULL,
        [PfcConfidence] nvarchar(20) NULL,
        [PaymentChannel] nvarchar(20) NULL,
        [TransactionType] nvarchar(20) NULL,
        [IsoCurrencyCode] nvarchar(10) NULL,
        [Pending] bit NOT NULL,
        [SyncedAt] datetimeoffset NOT NULL,
        [RemovedAt] datetimeoffset NULL,
        [TenantId] nvarchar(64) NOT NULL,
        CONSTRAINT [PK_BankTransaction] PRIMARY KEY ([BankTransactionId]),
        CONSTRAINT [FK_BankTransaction_FinancialAccount_FinancialAccountId] FOREIGN KEY ([FinancialAccountId]) REFERENCES [FinancialAccount] ([FinancialAccountId]) ON DELETE CASCADE
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107015830_AddPlaidSync'
)
BEGIN
    CREATE INDEX [IX_InstitutionAccessItem_ItemId] ON [InstitutionAccessItem] ([ItemId]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107015830_AddPlaidSync'
)
BEGIN
    CREATE INDEX [IX_BankTransaction_FinancialAccountId_BudgetDate] ON [BankTransaction] ([FinancialAccountId], [BudgetDate]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107015830_AddPlaidSync'
)
BEGIN
    CREATE INDEX [IX_BankTransaction_PlaidTransactionId] ON [BankTransaction] ([PlaidTransactionId]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107015830_AddPlaidSync'
)
BEGIN
    CREATE INDEX [IX_FinancialAccount_InstitutionAccessItemId] ON [FinancialAccount] ([InstitutionAccessItemId]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107015830_AddPlaidSync'
)
BEGIN
    CREATE INDEX [IX_FinancialAccount_PlaidAccountId] ON [FinancialAccount] ([PlaidAccountId]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107015830_AddPlaidSync'
)
BEGIN
    CREATE UNIQUE INDEX [IX_PlaidWebhookEvent_BodySha256] ON [PlaidWebhookEvent] ([BodySha256]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107015830_AddPlaidSync'
)
BEGIN
    CREATE INDEX [IX_SyncRun_InstitutionAccessItemId_StartedAt] ON [SyncRun] ([InstitutionAccessItemId], [StartedAt]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107015830_AddPlaidSync'
)
BEGIN
    INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    VALUES (N'20261107015830_AddPlaidSync', N'8.0.2');
END;
GO

COMMIT;
GO

