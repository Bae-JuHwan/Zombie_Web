using System.Data;
using Microsoft.Data.SqlClient;

namespace ZombieStat;

public sealed record PlayerResult(string Nickname, int ZombieKills, int Damage, int PlayerId);
public sealed record MatchResult(int MatchId, int PlayTime, bool Cleared,
    DateTime? RecordedAt, List<PlayerResult> Players);
public sealed record PlayerHistory(string Nickname, List<MatchResult> Matches, int? PlayerId);

public sealed class MatchStore(IConfiguration configuration)
{
    private SqlConnection Connect() => new(configuration.GetConnectionString("DefaultConnection"));

    public async Task<int> Save(MatchRequest request, CancellationToken cancellationToken)
    {
        await using var connection = Connect();
        await connection.OpenAsync(cancellationToken);
        await using var transaction = (SqlTransaction)await connection.BeginTransactionAsync(cancellationToken);
        using var command = connection.CreateCommand();
        command.Transaction = transaction;
        // Serialize writes so concurrent games can safely look up or insert the same nickname.
        command.CommandText = """
            DECLARE @Status int;
            EXEC @Status = sp_getapplock @Resource = 'ZombieStat.MatchWrite', @LockMode = 'Exclusive', @LockTimeout = 5000;
            IF @Status < 0 THROW 50001, 'Could not lock match storage.', 1;
            """;
        await command.ExecuteNonQueryAsync(cancellationToken);

        command.CommandText = """
            INSERT INTO dbo.[Match] (PlayTime, Cleared) VALUES (@PlayTime, @Cleared);
            DECLARE @MatchId int = CONVERT(int, SCOPE_IDENTITY());
            INSERT INTO dbo.MatchMetadata (MatchId) VALUES (@MatchId);
            SELECT @MatchId;
            """;
        command.Parameters.Add("@PlayTime", SqlDbType.Int).Value = request.PlayTime;
        command.Parameters.Add("@Cleared", SqlDbType.Bit).Value = request.Cleared;
        var matchId = (int)(await command.ExecuteScalarAsync(cancellationToken))!;

        command.Parameters.Clear();
        command.CommandText = """
            DECLARE @PlayerId int;
            SELECT @PlayerId = PlayerId FROM dbo.Player WHERE Nickname = @Nickname;
            IF @PlayerId IS NULL
            BEGIN
                INSERT INTO dbo.Player (Nickname) VALUES (@Nickname);
                SET @PlayerId = CONVERT(int, SCOPE_IDENTITY());
            END;

            IF EXISTS (SELECT 1 FROM dbo.MatchPlayer WHERE MatchId = @MatchId AND PlayerId = @PlayerId)
                UPDATE dbo.MatchPlayer
                SET ZombieKills = IIF(ZombieKills > @Kills, ZombieKills, @Kills),
                    Damage = IIF(Damage > @Damage, Damage, @Damage)
                WHERE MatchId = @MatchId AND PlayerId = @PlayerId;
            ELSE
                INSERT INTO dbo.MatchPlayer (MatchId, PlayerId, ZombieKills, Damage)
                VALUES (@MatchId, @PlayerId, @Kills, @Damage);
            """;
        command.Parameters.Add("@MatchId", SqlDbType.Int).Value = matchId;
        var nickname = command.Parameters.Add("@Nickname", SqlDbType.NVarChar, MatchPlayerRequest.NicknameLimit);
        var kills = command.Parameters.Add("@Kills", SqlDbType.Int);
        var damage = command.Parameters.Add("@Damage", SqlDbType.Int);
        foreach (var player in request.Players)
        {
            nickname.Value = player.Nickname.Trim();
            kills.Value = player.ZombieKills;
            damage.Value = player.Damage;
            await command.ExecuteNonQueryAsync(cancellationToken);
        }

        await transaction.CommitAsync(cancellationToken);
        return matchId;
    }

    public async Task<PlayerHistory> GetPlayer(string nickname, CancellationToken cancellationToken)
    {
        await using var connection = Connect();
        await connection.OpenAsync(cancellationToken);
        using var command = connection.CreateCommand();
        command.CommandText = "SELECT PlayerId, Nickname FROM dbo.Player WHERE Nickname = @Nickname;";
        command.Parameters.Add("@Nickname", SqlDbType.NVarChar, MatchPlayerRequest.NicknameLimit).Value = nickname;
        int playerId;
        await using (var reader = await command.ExecuteReaderAsync(cancellationToken))
        {
            if (!await reader.ReadAsync(cancellationToken))
                return new(nickname, [], null);
            playerId = reader.GetInt32(0);
            nickname = reader.GetString(1);
        }
        return new(nickname, await ReadMatches(connection, playerId, cancellationToken), playerId);
    }

    public async Task<List<MatchResult>> GetRecent(CancellationToken cancellationToken)
    {
        await using var connection = Connect();
        await connection.OpenAsync(cancellationToken);
        return await ReadMatches(connection, null, cancellationToken);
    }

    private static async Task<List<MatchResult>> ReadMatches(SqlConnection connection, int? playerId,
        CancellationToken cancellationToken)
    {
        using var command = connection.CreateCommand();
        // Limit matches before joining participants to preserve complete squads.
        var selection = playerId.HasValue
            ? "SELECT MatchId FROM dbo.MatchPlayer WHERE PlayerId = @PlayerId"
            : "SELECT TOP (30) MatchId FROM dbo.[Match] ORDER BY MatchId DESC";
        command.CommandText = $"""
            WITH SelectedMatches AS ({selection})
            SELECT m.MatchId, m.PlayTime, m.Cleared, p.Nickname, mp.ZombieKills, mp.Damage,
                p.PlayerId, mm.RecordedAt
            FROM SelectedMatches s
            JOIN dbo.[Match] m ON m.MatchId = s.MatchId
            JOIN dbo.MatchPlayer mp ON m.MatchId = mp.MatchId
            JOIN dbo.Player p ON p.PlayerId = mp.PlayerId
            LEFT JOIN dbo.MatchMetadata mm ON m.MatchId = mm.MatchId
            ORDER BY m.MatchId DESC, p.PlayerId;
            """;
        if (playerId.HasValue)
            command.Parameters.Add("@PlayerId", SqlDbType.Int).Value = playerId.Value;

        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        var matches = new List<MatchResult>();
        MatchResult? match = null;
        while (await reader.ReadAsync(cancellationToken))
        {
            var id = reader.GetInt32(0);
            if (match?.MatchId != id)
            {
                DateTime? recordedAt = reader.IsDBNull(7) ? null :
                    DateTime.SpecifyKind(reader.GetDateTime(7), DateTimeKind.Utc);
                match = new(id, reader.GetInt32(1), reader.GetBoolean(2), recordedAt, []);
                matches.Add(match);
            }
            match.Players.Add(new(reader.GetString(3), reader.GetInt32(4), reader.GetInt32(5), reader.GetInt32(6)));
        }
        return matches;
    }
}
