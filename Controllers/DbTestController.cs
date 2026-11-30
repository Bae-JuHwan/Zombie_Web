using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;

namespace ZombieStat.Controllers
{
    [ApiController]
    [Route("api/dbtest")]
    public class DbTestController : ControllerBase
    {
        private readonly IConfiguration _configuration;

        public DbTestController(IConfiguration configuration)
        {
            _configuration = configuration;
        }

        [HttpGet]
        public IActionResult TestConnection()
        {
            string? connectionString =
                _configuration.GetConnectionString("DefaultConnection");

            using SqlConnection connection = new SqlConnection(connectionString);

            connection.Open();

            return Ok(new
            {
                message = "Database Connected"
            });
        }
    }
}