SET QUOTED_IDENTIFIER ON;
GO
BEGIN TRANSACTION;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107161152_AddAssistantUsage'
)
BEGIN
    CREATE TABLE [AssistantUsage] (
        [AssistantUsageId] bigint NOT NULL IDENTITY,
        [UserId] nvarchar(200) NOT NULL,
        [LocalDate] date NOT NULL,
        [StartedAt] datetimeoffset NOT NULL,
        [FinishedAt] datetimeoffset NULL,
        [Outcome] nvarchar(20) NOT NULL,
        [Model] nvarchar(100) NULL,
        [PromptVersion] nvarchar(40) NULL,
        [InputTokens] int NOT NULL,
        [OutputTokens] int NOT NULL,
        [CacheReadTokens] int NOT NULL,
        [ToolCalls] int NOT NULL,
        [DurationMs] int NOT NULL,
        [TenantId] nvarchar(64) NOT NULL,
        CONSTRAINT [PK_AssistantUsage] PRIMARY KEY ([AssistantUsageId])
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107161152_AddAssistantUsage'
)
BEGIN
    CREATE INDEX [IX_AssistantUsage_LocalDate] ON [AssistantUsage] ([LocalDate]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107161152_AddAssistantUsage'
)
BEGIN
    CREATE INDEX [IX_AssistantUsage_UserId_StartedAt] ON [AssistantUsage] ([UserId], [StartedAt]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261107161152_AddAssistantUsage'
)
BEGIN
    INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    VALUES (N'20261107161152_AddAssistantUsage', N'8.0.2');
END;
GO

COMMIT;
GO


