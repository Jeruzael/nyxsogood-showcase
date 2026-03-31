# nyxsogood showcase

Fashion closet grid for AI influencer Nyx. Visitors browse outfits and tap through to TikTok Shop affiliate links.

## How to add outfits

Edit `data/outfits.json` and add an entry to the `outfits` array:

```json
{
  "id": "unique-slug",
  "name": "Outfit Name",
  "image": "/images/outfits/your-image.jpg",
  "products": [
    {
      "name": "Product Name",
      "image": "/images/products/product-image.jpg",
      "tiktokUrl": "https://www.tiktok.com/your-affiliate-link"
    }
  ]
}
```

Drop images into `images/outfits/` and `images/products/`. Recommended sizes:
- Outfit images: max 800px wide, 3:4 aspect ratio
- Product images: max 400px wide, square

## Local development

```bash
docker build -t nyxsogood .
docker run -p 8080:80 nyxsogood
# Open http://localhost:8080
```

## Deploy

Deployed to `nyxsogood.exorex.org` via MCP `vps_docker_app_deploy`.
