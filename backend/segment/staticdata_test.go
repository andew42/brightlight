package segment

import (
	"encoding/json"
	"os"
	"testing"

	"github.com/andew42/brightlight/config"
	"github.com/andew42/brightlight/framebuffer"
)

// The UI takes segment lengths from static-data-<site>.json, a second copy of
// what the strip layout defines, so a change to one must be made to the other.
// Checks the active site, set BRIGHTLIGHT_SITE=bedroom to check the bedroom
func TestStaticDataMatchesNamedSegments(t *testing.T) {

	raw, err := os.ReadFile("../ui-config/static-data-" + config.Site + ".json")
	if err != nil {
		t.Fatal(err)
	}
	var data struct {
		Segments []struct {
			Name string
			Len  uint
		}
	}
	if err := json.Unmarshal(raw, &data); err != nil {
		t.Fatal(err)
	}
	if len(data.Segments) != len(allNamedSegments) {
		t.Errorf("static data has %d segments, want %d", len(data.Segments), len(allNamedSegments))
	}

	fb := framebuffer.NewFrameBuffer()
	for _, s := range data.Segments {
		ns, err := GetNamedSegment(s.Name)
		if err != nil {
			t.Error(err)
			continue
		}
		if got := ns.GetSegment(fb).Len(); got != s.Len {
			t.Errorf("segment %q is %d LEDs, static data says %d", s.Name, got, s.Len)
		}
	}
}
