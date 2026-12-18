SET QUOTED_IDENTIFIER ON;
GO
BEGIN TRANSACTION;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107190320_AddAssistantAction'
)
BEGIN
    CREATE TABLE [AssistantAction] (
        [AssistantActionId] uniqueidentifier NOT NULL,
        [UserId] nvarchar(200) NOT NULL,
        [Kind] nvarchar(20) NOT NULL,
        [Status] nvarchar(20) NOT NULL,
        [RequestJson] nvarchar(max) NOT NULL,
        [ChangeJson] nvarchar(max) NOT NULL,
        [BeforeJson] nvarchar(max) NULL,
        [AppliedJson] nvarchar(max) NULL,
        [CardJson] nvarchar(max) NOT NULL,
        [Fingerprint] nvarchar(64) NOT NULL,
        [Summary] nvarchar(200) NOT NULL,
        [AffectedCount] int NOT NULL,
        [CanUndo] bit NOT NULL,
        [ResultText] nvarchar(300) NULL,
        [CreatedAt] datetimeoffset NOT NULL,
        [ExpiresAt] datetimeoffset NOT NULL,
        [ConfirmedAt] datetimeoffset NULL,
        [UndoUntil] datetimeoffset NULL,
        [UndoneAt] datetimeoffset NULL,
        [TenantId] nvarchar(64) NOT NULL,
        CONSTRAINT [PK_AssistantAction] PRIMARY KEY ([AssistantActionId])
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107190320_AddAssistantAction'
)
BEGIN
    CREATE INDEX [IX_AssistantAction_UserId_ConfirmedAt] ON [AssistantAction] ([UserId], [ConfirmedAt]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107190320_AddAssistantAction'
)
BEGIN
    CREATE INDEX [IX_AssistantAction_UserId_CreatedAt] ON [AssistantAction] ([UserId], [CreatedAt]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107190320_AddAssistantAction'
)
BEGIN
    INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    VALUES (N'20261107190320_AddAssistantAction', N'8.0.2');
END;
GO

COMMIT;
GO

