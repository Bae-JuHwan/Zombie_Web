using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Mvc;

namespace ZombieStat;

[ApiController]
[Route("api/match")]
public sealed class MatchController(MatchStore store) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Recent(CancellationToken cancellationToken) =>
        Ok(new { matches = await store.GetRecent(cancellationToken) });

    [HttpPost]
    public async Task<IActionResult> SaveMatch(MatchRequest request, CancellationToken cancellationToken)
    {
        if (request.Players.Any(player => player is null || string.IsNullOrWhiteSpace(player.Nickname)))
            return BadRequest(new { message = "플레이어 닉네임을 입력해 주세요." });

        var matchId = await store.Save(request, cancellationToken);
        return Ok(new { message = "Match saved", matchId });
    }
}

public sealed class MatchRequest
{
    [JsonRequired, Range(0, int.MaxValue)]
    public int PlayTime { get; set; }

    [JsonRequired]
    public bool Cleared { get; set; }

    [Required, MinLength(1), MaxLength(64)]
    public List<MatchPlayerRequest> Players { get; set; } = [];
}

public sealed class MatchPlayerRequest
{
    public const int NicknameLimit = 50;

    [Required, StringLength(NicknameLimit)]
    public string Nickname { get; set; } = "";

    [Range(0, int.MaxValue)]
    public int ZombieKills { get; set; }

    [Range(0, int.MaxValue)]
    public int Damage { get; set; }
}
