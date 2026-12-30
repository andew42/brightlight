package animations

import (
	"math"
	"math/rand"

	"github.com/andew42/brightlight/framebuffer"
	"github.com/andew42/brightlight/segment"
)

// Lava effect: distinct blobs of one colour drift slowly through a
// background colour, merging and separating like wax in a lava lamp.
// Each blob's position and size are driven by summed sine waves with
// randomised frequencies and phases. The blobs contribute to a
// metaball-style field which is soft-thresholded so blob interiors are
// solid colour with rounded edges that blend into the background.

type lavaBlob struct {
	// Drift frequencies and phases (primary slow drift + faster wobble)
	w1, p1 float64
	w2, p2 float64
	// Size breathing frequency and phase. The random phase both puts each
	// blob at a different size to start with and keeps them from breathing
	// in step with one another
	w3, p3 float64
}

type lava struct {
	blobColour float64Rgb
	background float64Rgb
	speed      float64
	// Blob radius in LEDs sweeps between these two, set by the size sliders
	radiusMin float64
	radiusMax float64
	blobs     []lavaBlob
}

// Rgb as floats to avoid per-pixel byte conversions while blending
type float64Rgb struct {
	r, g, b float64
}

func toFloat64Rgb(c framebuffer.Rgb) float64Rgb {
	return float64Rgb{float64(c.Red), float64(c.Green), float64(c.Blue)}
}

// The speed slider runs 1..25 and maps exponentially onto a drift rate,
// 25 being the fastest, so the bottom of the slider is a barely
// perceptible creep.
const (
	lavaSpeedSteps  = 25
	lavaSlowestRate = 0.002
	lavaFastestRate = 1.0
	// Blobs grow and shrink at a fraction of their drift rate, so a blob
	// crosses the segment several times over one min-to-max-to-min cycle
	lavaSizeRate = 0.3
	// Field strengths between which background blends into solid blob
	lavaFieldEdge  = 0.15
	lavaFieldSolid = 0.75
)

// Width in LEDs of a lone blob of radius 1, measured between the points
// half way through its soft edges. The size sliders are blob widths in LEDs
// so are divided by this to give a radius
var lavaWidthPerRadius = 2 * math.Sqrt(-math.Log((lavaFieldEdge+lavaFieldSolid)/2)/3)

func lavaSpeedRate(speed int) float64 {
	speed = min(max(speed, 1), lavaSpeedSteps)
	return lavaSlowestRate * math.Pow(lavaFastestRate/lavaSlowestRate,
		float64(speed-1)/float64(lavaSpeedSteps-1))
}

func newLava(blobColour framebuffer.Rgb, background framebuffer.Rgb, speed int, blobCount int, sizeMin int, sizeMax int) *lava {

	blobs := make([]lavaBlob, blobCount)
	for i := range blobs {
		blobs[i] = lavaBlob{
			w1: 0.6 + rand.Float64()*0.8,
			p1: rand.Float64() * 2 * math.Pi,
			w2: 1.3 + rand.Float64()*1.4,
			p2: rand.Float64() * 2 * math.Pi,
			w3: 0.6 + rand.Float64()*0.8,
			p3: rand.Float64() * 2 * math.Pi,
		}
	}

	// Tolerate the sliders being set the wrong way round
	sizeMin, sizeMax = max(sizeMin, 1), max(sizeMax, 1)
	if sizeMin > sizeMax {
		sizeMin, sizeMax = sizeMax, sizeMin
	}

	return &lava{
		blobColour: toFloat64Rgb(blobColour),
		background: toFloat64Rgb(background),
		speed:      lavaSpeedRate(speed),
		radiusMin:  float64(sizeMin) / lavaWidthPerRadius,
		radiusMax:  float64(sizeMax) / lavaWidthPerRadius,
		blobs:      blobs,
	}
}

// Radius of a blob at size-time tSize. It sweeps the full min..max range,
// each blob at its own phase so they are all a different size at any one
// moment and none of them breathes in step with the others
func (l *lava) blobRadius(b lavaBlob, tSize float64) float64 {
	return l.radiusMin + (l.radiusMax-l.radiusMin)*(0.5+0.5*math.Sin(b.w3*tSize+b.p3))
}

func smoothstep(edge0 float64, edge1 float64, x float64) float64 {
	t := (x - edge0) / (edge1 - edge0)
	if t < 0 {
		t = 0
	} else if t > 1 {
		t = 1
	}
	return t * t * (3 - 2*t)
}

// animation interface
func (l *lava) animateFrame(frameCount uint, frame segment.Segment) {

	if frame.Len() == 0 {
		return
	}

	// Frame period is 40ms so t advances 0.04 * speed per real second
	t := float64(frameCount) * 0.04 * l.speed

	// Size changes more slowly than the blobs drift
	tSize := t * lavaSizeRate

	// Precompute each blob's position and radius, in LEDs, for this frame
	last := float64(frame.Len() - 1)
	positions := make([]float64, len(l.blobs))
	radii := make([]float64, len(l.blobs))
	for k, b := range l.blobs {
		// Slow primary drift plus a faster low amplitude wobble,
		// amplitudes sum to <0.5 so blobs stay within the segment
		positions[k] = last * (0.5 + 0.36*math.Sin(b.w1*t+b.p1) + 0.14*math.Sin(b.w2*t+b.p2))
		radii[k] = l.blobRadius(b, tSize)
	}

	for i := uint(0); i < frame.Len(); i++ {
		// Metaball field: gaussian contribution from each blob so
		// nearby blobs merge smoothly into a single larger blob
		field := 0.0
		for k := range l.blobs {
			d := (float64(i) - positions[k]) / radii[k]
			field += math.Exp(-d * d * 3.0)
		}

		// Soft threshold: solid blob interior, rounded blended edge
		a := smoothstep(lavaFieldEdge, lavaFieldSolid, field)

		frame.Set(i, framebuffer.NewRgb(
			byte(l.background.r+(l.blobColour.r-l.background.r)*a),
			byte(l.background.g+(l.blobColour.g-l.background.g)*a),
			byte(l.background.b+(l.blobColour.b-l.background.b)*a)))
	}
}
