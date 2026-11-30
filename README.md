# ZombieStat

Unreal Engine으로 만든 SYJ 협동 좀비 FPS의 경기 기록을 저장하고 조회하는 ASP.NET Core 웹입니다.

## 온라인 데모

[ZombieStat 데모 열기](https://bae-juhwan.github.io/Zombie_Web/)

**레이븐 전적 보기**를 누르거나 닉네임을 검색하면 예시 경기와 참가자별 기록을 확인할 수 있습니다. 데모는 가상 전적을 사용합니다.

## 실행

현재 PC에서는 기존 SQL Server Express의 `ZombieStatDB`를 사용합니다. DB와 테이블을 처음 설치하는 환경에서는 SQL Server에 빈 `ZombieStatDB`를 만들고 다음 스키마를 적용합니다. 기존 전적 DB에도 스키마를 적용할 수 있습니다. 이전에 저장 시각이 자체적으로 기록되지 않은 경기는 날짜 없이 표시됩니다.

```powershell
sqlcmd -S 'lpc:.\SQLEXPRESS' -E -C -b -d ZombieStatDB -i Schema.sql
dotnet run --launch-profile http
```

브라우저에서 <http://localhost:5068>을 엽니다. SQL Server 위치나 인증 방식이 다르면 `ConnectionStrings__DefaultConnection` 환경 변수에 연결 문자열을 지정합니다.

## SYJ 게임과 연결

1. 웹을 먼저 실행합니다.
2. 기존 SYJ GameServer와 UE 클라이언트를 실행해 닉네임으로 입장합니다.
3. GameServer는 마지막 탈출 문을 열면 클리어로, 전원 사망 또는 트럭 파괴 시 실패로 기록합니다. 경기 종료 시 `POST http://localhost:5068/api/match`로 결과를 전송합니다. 전송이 성공하면 GameServer 콘솔에 `POST succeeded`가 표시됩니다.
4. 웹에서 닉네임을 검색해 경기 결과, 플레이 시간, 참가자별 좀비 처치 수와 피해량을 확인합니다.

GameServer와 웹을 서로 다른 환경에서 실행할 때는 해당 서버에서 접근 가능한 웹 주소를 `MATCH_RESULT_URL`에 지정합니다. 기존 GameServer의 종료 통계 전송에는 인증 및 자동 재시도가 없으므로 현재 구성은 로컬 실행을 전제로 합니다.

