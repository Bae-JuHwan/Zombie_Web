using Microsoft.AspNetCore.Mvc;

namespace ZombieStat.Controllers
{
    [ApiController]
    [Route("api/test")]
    public class TestController : ControllerBase
    {
        [HttpGet]
        public IActionResult Get()
        {
            return Ok(new
            {
                message = "ZombieStat Server Running"
            });
        }
    }
}