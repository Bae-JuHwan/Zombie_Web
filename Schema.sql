SET XACT_ABORT ON;
SET QUOTED_IDENTIFIER ON;
BEGIN TRANSACTION;
IF OBJECT_ID(N'dbo.Player', N'U') IS NULL
    CREATE TABLE dbo.Player (PlayerId int IDENTITY PRIMARY KEY, Nickname nvarchar(50) NOT NULL UNIQUE);
IF OBJECT_ID(N'dbo.Match', N'U') IS NULL
    CREATE TABLE dbo.[Match] (MatchId int IDENTITY PRIMARY KEY, PlayTime int NOT NULL, Cleared bit NOT NULL);
IF OBJECT_ID(N'dbo.MatchPlayer', N'U') IS NULL
    CREATE TABLE dbo.MatchPlayer (
        MatchId int NOT NULL REFERENCES dbo.[Match](MatchId),
        PlayerId int NOT NULL REFERENCES dbo.Player(PlayerId),
        ZombieKills int NOT NULL, Damage int NOT NULL,
        PRIMARY KEY (MatchId, PlayerId)
    );
IF OBJECT_ID(N'dbo.MatchMetadata', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.MatchMetadata (
        MatchId int NOT NULL PRIMARY KEY REFERENCES dbo.[Match](MatchId),
        RecordedAt datetime2(0) NOT NULL DEFAULT SYSUTCDATETIME()
    );
END;
IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE object_id = OBJECT_ID(N'dbo.MatchPlayer') AND name = N'IX_MatchPlayer_PlayerId'
)
    CREATE INDEX IX_MatchPlayer_PlayerId ON dbo.MatchPlayer(PlayerId, MatchId);
COMMIT TRANSACTION;
