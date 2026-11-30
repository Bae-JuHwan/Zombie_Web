using Microsoft.AspNetCore.Mvc;

namespace ZombieStat;

[ApiController]
[Route("api/player")]
public sealed class PlayerController(MatchStore store) : ControllerBase
{
    [HttpGet]
    public Task<IActionResult> Search([FromQuery] string nickname, CancellationToken cancellationToken) =>
        GetPlayer(nickname, cancellationToken);

    [HttpGet("{nickname}")]
    public async Task<IActionResult> GetPlayer(string nickname, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(nickname) || nickname.Length > MatchPlayerRequest.NicknameLimit)
            return BadRequest(new { message = "닉네임은 1~50자로 입력해 주세요." });

        return Ok(await store.GetPlayer(nickname, cancellationToken));
    }
}
