using Microsoft.EntityFrameworkCore;

namespace Supplier.Infrastructure.Persistence;

public sealed class SupplierDbContext(DbContextOptions<SupplierDbContext> options)
    : DbContext(options)
{
    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        // Existing table mappings are added after legacy schema discovery.
        // Do not generate/apply migrations against production during bootstrap.
    }
}
