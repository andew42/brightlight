import * as React from "react";
import './VerticalSlider.css';

// Finger travel for a change of one, whatever the range. Setting the value
// from the finger position made a change of one about a pixel on a phone, so a
// drag moves the value from where it is instead: slower than the finger, a
// few swipes for the full range, and with no jump when the finger lands
const PIXELS_PER_STEP = 3;

// A quick touch that stays this close to where it landed is a tap, which goes
// straight to that position. A slower one is a drag that didn't get going and
// does nothing, rather than losing the value to a jump
const TAP_PIXELS = 8;
const TAP_MS = 250;

// props - label, min, max, pos, onPosChange(pos), sliderColour, trackImage, className
export default class VerticalSlider extends React.Component {

    constructor(props) {
        super(props);
        this.trackElement = React.createRef();
    }

    // Inform the caller of a new whole number position within range
    changeTo(pos) {
        pos = Math.round(Math.min(Math.max(pos, this.props.min), this.props.max));
        if (pos !== this.props.pos)
            this.props.onPosChange(pos);
    }

    onPointerDown(e) {
        // Ignore a second finger or anything but the main mouse button
        if (this.drag !== undefined || e.button !== 0)
            return;
        // Capture so that a swipe can run on past the ends of the slider
        e.currentTarget.setPointerCapture(e.pointerId);
        this.drag = {id: e.pointerId, startY: e.clientY, startTime: e.timeStamp, moving: false};
    }

    onPointerMove(e) {
        let drag = this.drag;
        if (drag === undefined || drag.id !== e.pointerId)
            return;
        if (!drag.moving) {
            if (Math.abs(e.clientY - drag.startY) < TAP_PIXELS)
                return;
            // Drag starts from here so the value doesn't jump by TAP_PIXELS
            drag.moving = true;
            drag.pos = this.props.pos;
            drag.lastY = e.clientY;
            return;
        }
        // Clip as we go so reversing at either end responds immediately
        drag.pos = Math.min(Math.max(
            drag.pos + (drag.lastY - e.clientY) / PIXELS_PER_STEP, this.props.min), this.props.max);
        drag.lastY = e.clientY;
        this.changeTo(drag.pos);
    }

    onPointerUp(e) {
        let drag = this.drag;
        if (drag === undefined || drag.id !== e.pointerId)
            return;
        this.drag = undefined;
        if (!drag.moving && e.timeStamp - drag.startTime < TAP_MS) {
            let r = this.trackElement.current.getBoundingClientRect();
            this.changeTo(this.props.min +
                (r.bottom - e.clientY) / r.height * (this.props.max - this.props.min));
        }
    }

    onPointerCancel(e) {
        if (this.drag !== undefined && this.drag.id === e.pointerId)
            this.drag = undefined;
    }

    render() {
        let {label, min, max, pos} = this.props;
        return <div className={'vs-slider ' + (this.props.className || '')}>
            <div className='vs-slider-label'>{label}</div>
            <div className='vs-slider-value'>{pos.toFixed(0)}</div>
            <StepButton label={label + ' up'} onStep={() => this.changeTo(Math.round(pos) + 1)}>+</StepButton>
            <div className='vs-slider-touch'
                 onPointerDown={e => this.onPointerDown(e)}
                 onPointerMove={e => this.onPointerMove(e)}
                 onPointerUp={e => this.onPointerUp(e)}
                 onPointerCancel={e => this.onPointerCancel(e)}>
                <div ref={this.trackElement}
                     className='vs-slider-track'
                     style={{backgroundColor: this.props.sliderColour, backgroundImage: this.props.trackImage}}>
                    <div className='vs-slider-thumb-container'
                         style={{top: (max - pos) / (max - min) * 100 + '%'}}>
                        <div className='vs-slider-thumb'/>
                    </div>
                </div>
            </div>
            <StepButton label={label + ' down'} onStep={() => this.changeTo(Math.round(pos) - 1)}>−</StepButton>
        </div>
    }
}

// Chrome drops the click from a tap that closely follows a swipe, which is just
// when a step is wanted, so act on the pointer. A click with no detail is from
// the keyboard
function StepButton({label, onStep, children}) {
    return <button className='vs-slider-step'
                   aria-label={label}
                   onPointerUp={e => e.button === 0 && onStep()}
                   onClick={e => e.detail === 0 && onStep()}>{children}</button>;
}
