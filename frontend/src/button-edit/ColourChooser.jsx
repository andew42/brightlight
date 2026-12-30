import * as React from "react";
import './ColourChooser.css';
import Dialog from "../dialog/Dialog";
import VerticalSlider from "../buttons/VerticalSlider";
import Colour from "../colour/Colour";

const MODES = ['HSB', 'RGB'];

// The last mode used is remembered on this device. Storage can be blocked, in
// which case it's just not remembered
function loadMode() {
    try {
        let mode = localStorage.getItem('colourMode');
        return MODES.includes(mode) ? mode : MODES[0];
    } catch {
        return MODES[0];
    }
}

function saveMode(mode) {
    try {
        localStorage.setItem('colourMode', mode);
    } catch {
        // Not remembered
    }
}

export default class ColourChooser extends React.Component {
    // props: colour, trigger, onColourChanged

    constructor(props) {
        super(props);
        this.state = {open: false, mode: loadMode()};
    }

    onOpen() {
        // Remember the colour to go back to if we cancel. Pick up the mode as
        // it may have been changed by another colour's chooser
        this.initialColour = new Colour(this.props.colour);
        this.setState({open: true, mode: loadMode()});
    }

    onModeChanged(mode) {
        saveMode(mode);
        this.setState({mode: mode});
    }

    render() {
        let colour = new Colour(this.props.colour);
        return <>
            <span onClick={() => this.onOpen()}>{this.props.trigger}</span>
            <Dialog open={this.state.open}
                    header='Choose Colour'
                    actions={[
                        {key: 'ok', content: 'OK', primary: true, onClick: () => this.setState({open: false})},
                        {key: 'cancel', content: 'Cancel', onClick: () => {
                            this.props.onColourChanged(this.initialColour);
                            this.setState({open: false});
                        }}
                    ]}
                    onClose={() => this.setState({open: false})}>
                <div className='cp-content-height'>
                    <div className='cp-top'>
                        <ColourSwatch colour={colour.asColourString()}/>
                        {MODES.map(m => <button key={m}
                                                className={'cp-mode' + (m === this.state.mode ? ' cp-mode-selected' : '')}
                                                aria-pressed={m === this.state.mode}
                                                onClick={() => this.onModeChanged(m)}>{m}</button>)}
                    </div>
                    <div className='cp-sliders'>
                        {this.state.mode === 'RGB' ?
                            <RgbSliders colour={colour} onColourChanged={this.props.onColourChanged}/> :
                            <HsbSliders colour={colour} onColourChanged={this.props.onColourChanged}/>}
                    </div>
                </div>
            </Dialog>
        </>;
    }
}

function HsbSliders({colour, onColourChanged}) {
    let {h, s, v} = colour;
    let saturatedColour = new Colour({h: h, s: 100, v: 100}).asColourString();
    return <>
        <VerticalSlider key='h' label='Hue' className='cp-slider cp-slider-hue'
                        min={0} max={360} pos={h}
                        onPosChange={p => onColourChanged(new Colour({h: p, s: s, v: v}))}/>
        <VerticalSlider key='s' label='Saturation' className='cp-slider cp-slider-saturation'
                        min={0} max={100} pos={s}
                        onPosChange={p => onColourChanged(new Colour({h: h, s: p, v: v}))}
                        sliderColour={saturatedColour}/>
        <VerticalSlider key='v' label='Brightness' className='cp-slider cp-slider-value'
                        min={0} max={100} pos={v}
                        onPosChange={p => onColourChanged(new Colour({h: h, s: s, v: p}))}
                        sliderColour={saturatedColour}/>
    </>;
}

// Each track shows the colours that moving its slider would give
function RgbSliders({colour, onColourChanged}) {
    let {r, g, b} = colour;
    return [['Red', 'r'], ['Green', 'g'], ['Blue', 'b']].map(([label, channel]) => {
        let withChannel = p => new Colour({r: r, g: g, b: b, [channel]: p});
        return <VerticalSlider key={channel} label={label} className='cp-slider'
                               min={0} max={255} pos={colour[channel]}
                               onPosChange={p => onColourChanged(withChannel(p))}
                               trackImage={`linear-gradient(to top, ${withChannel(0).asColourString()}, ${withChannel(255).asColourString()})`}/>;
    });
}

function ColourSwatch({colour}) {
    return <div className='cp-colour-swatch' style={{backgroundColor: colour}}/>;
}
