/** The Base preset on its own, so code that needs only it doesn't bundle the others. */
export declare const base: {
    neutral: string[];
    colorModel: "lab";
    colors: {
        red: string;
        yellow: string;
        green: string;
        blue: string;
        purple: string;
    };
};
/**
 * Huet's preset themes, by name. Each one renders on any background, so
 * there's no separate dark variant: pass `background: 0` for dark mode.
 */
export declare const themes: {
    Base: {
        neutral: string[];
        colorModel: "lab";
        colors: {
            red: string;
            yellow: string;
            green: string;
            blue: string;
            purple: string;
        };
    };
    Radioactive: {
        neutral: string[];
        colorModel: "lab";
        colors: {
            red: string;
            yellow: string;
            green: string;
            blue: string;
            purple: string;
        };
        signalLightness: {
            onLight: number;
            onDark: number;
        };
    };
    Blueprint: {
        neutral: string[];
        colorModel: "lrgb";
        colors: {
            red: string;
            yellow: string;
            green: string;
            blue: string;
            purple: string;
        };
        signalLightness: {
            onLight: number;
            onDark: number;
        };
    };
    Terminal: {
        neutral: string[];
        colorModel: "lab";
        colors: {
            red: string;
            yellow: string;
            green: string;
            blue: string;
            purple: string;
        };
        signalLightness: {
            onLight: number;
            onDark: number;
        };
    };
    Paperback: {
        neutral: string[];
        colorModel: "lab";
        colors: {
            red: string;
            yellow: string;
            green: string;
            blue: string;
            purple: string;
        };
        signalLightness: {
            onLight: number;
            onDark: number;
        };
    };
    "Deep Dive": {
        neutral: string[];
        colorModel: "lab";
        colors: {
            red: string;
            yellow: string;
            green: string;
            blue: string;
            purple: string;
        };
        signalLightness: {
            onLight: number;
            onDark: number;
        };
    };
    "Royal Purple": {
        neutral: string[];
        colorModel: "lab";
        colors: {
            red: string;
            yellow: string;
            green: string;
            blue: string;
            purple: string;
        };
        signalLightness: {
            onLight: number;
            onDark: number;
        };
    };
    "Orange Boost": {
        neutral: string[];
        colorModel: "lab";
        colors: {
            red: string;
            yellow: string;
            green: string;
            blue: string;
            purple: string;
        };
        signalLightness: {
            onLight: number;
            onDark: number;
        };
    };
    "Faded Future": {
        neutral: string[];
        colorModel: "lab";
        colors: {
            red: string;
            yellow: string;
            green: string;
            blue: string;
            purple: string;
        };
        signalLightness: {
            onLight: number;
            onDark: number;
        };
    };
    "A Box of Macaroni": {
        neutral: string[];
        colorModel: "lab";
        colors: {
            red: string;
            yellow: string;
            green: string;
            blue: string;
            purple: string;
        };
        contrast: number;
        signalLightness: {
            onLight: number;
            onDark: number;
        };
    };
    Sunset: {
        neutral: string[];
        colorModel: "hcl";
        colors: {
            red: string;
            yellow: string;
            green: string;
            blue: string;
            purple: string;
        };
        signalLightness: {
            onLight: number;
            onDark: number;
        };
    };
    Astro: {
        neutral: string[];
        colorModel: "hcl";
        colors: {
            red: string;
            yellow: string;
            green: string;
            blue: string;
            purple: string;
        };
        signalLightness: {
            onLight: number;
            onDark: number;
        };
    };
};
