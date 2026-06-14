package handlers

import (
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
)

// GetImage handles GET /images/:image_id. It serves a single stored image's
// raw bytes, decoded from the base64 payload, with a content type sniffed
// from the data. Responses are immutable (image content never changes for a
// given id) and aggressively cacheable, so listing pages can ship photo ids
// only and let the browser fetch + cache each image once.
func (h *Handlers) GetImage(c *gin.Context) {
	id := c.Param("image_id")

	b64, err := h.Repo.GetImageBase64(c.Request.Context(), id)
	if err != nil {
		writeRepoErr(c, err)
		return
	}

	raw, err := base64.StdEncoding.DecodeString(strings.TrimSpace(b64))
	if err != nil {
		_ = c.Error(err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "corrupt image data"})
		return
	}

	sum := sha256.Sum256(raw)
	etag := `"` + hex.EncodeToString(sum[:16]) + `"`

	c.Header("Cache-Control", "public, max-age=31536000, immutable")
	c.Header("ETag", etag)

	if match := c.GetHeader("If-None-Match"); match == etag {
		c.Status(http.StatusNotModified)
		return
	}

	ct := http.DetectContentType(raw)
	c.Data(http.StatusOK, ct, raw)
}
