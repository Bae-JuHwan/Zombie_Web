const nicknames = new Map([
    [1, "레이븐"],
    [2, "바이퍼"],
    [3, "문라이트"],
    [4, "아이언"]
]);

// Fictional examples for the public portfolio demo.
const matches = [
    {
        matchId: 107, playTime: 641, cleared: true, recordedAt: "2026-05-24T11:40:00Z",
        players: [[1, 37, 12950], [2, 28, 9640], [3, 42, 14520]]
    },
    {
        matchId: 106, playTime: 403, cleared: false, recordedAt: "2026-05-24T11:17:00Z",
        players: [[1, 23, 7180], [2, 19, 6120]]
    },
    {
        matchId: 105, playTime: 574, cleared: true, recordedAt: "2026-05-23T09:31:00Z",
        players: [[2, 44, 14530], [4, 30, 10010]]
    },
    {
        matchId: 104, playTime: 331, cleared: false, recordedAt: "2026-05-23T09:15:00Z",
        players: [[1, 17, 5540], [3, 24, 7580], [4, 18, 6010]]
    },
    {
        matchId: 103, playTime: 698, cleared: true, recordedAt: "2026-05-22T12:04:00Z",
        players: [[1, 48, 15590], [3, 36, 12100]]
    },
    {
        matchId: 102, playTime: 482, cleared: false, recordedAt: "2026-05-22T11:46:00Z",
        players: [[2, 31, 9780], [3, 27, 8470], [4, 22, 7000]]
    }
].map(({ players, ...match }) => ({
    ...match,
    players: players.map(([playerId, zombieKills, damage]) => ({
        playerId, nickname: nicknames.get(playerId), zombieKills, damage
    }))
}));

export function getDemoRecords(nickname = "") {
    const query = nickname.trim();
    if (!query) return { matches };

    const entry = [...nicknames].find(([, name]) => name.normalize("NFC") === query.normalize("NFC"));
    if (!entry) return { nickname: query, playerId: null, matches: [] };

    const [playerId, name] = entry;
    return {
        nickname: name,
        playerId,
        matches: matches.filter(match => match.players.some(player => player.playerId === playerId))
    };
}
