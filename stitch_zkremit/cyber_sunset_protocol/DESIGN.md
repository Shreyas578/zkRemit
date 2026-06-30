---
name: Cyber-Sunset Protocol
colors:
  surface: '#0b1326'
  surface-dim: '#0b1326'
  surface-bright: '#31394d'
  surface-container-lowest: '#060e20'
  surface-container-low: '#131b2e'
  surface-container: '#171f33'
  surface-container-high: '#222a3d'
  surface-container-highest: '#2d3449'
  on-surface: '#dae2fd'
  on-surface-variant: '#b9cacb'
  inverse-surface: '#dae2fd'
  inverse-on-surface: '#283044'
  outline: '#849495'
  outline-variant: '#3a494b'
  surface-tint: '#00dbe7'
  primary: '#e1fdff'
  on-primary: '#00363a'
  primary-container: '#00f2ff'
  on-primary-container: '#006a71'
  inverse-primary: '#00696f'
  secondary: '#d0bcff'
  on-secondary: '#3c0091'
  secondary-container: '#571bc1'
  on-secondary-container: '#c4abff'
  tertiary: '#fff6f3'
  on-tertiary: '#552100'
  tertiary-container: '#ffd2bc'
  on-tertiary-container: '#a04400'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#74f5ff'
  primary-fixed-dim: '#00dbe7'
  on-primary-fixed: '#002022'
  on-primary-fixed-variant: '#004f54'
  secondary-fixed: '#e9ddff'
  secondary-fixed-dim: '#d0bcff'
  on-secondary-fixed: '#23005c'
  on-secondary-fixed-variant: '#5516be'
  tertiary-fixed: '#ffdbca'
  tertiary-fixed-dim: '#ffb690'
  on-tertiary-fixed: '#341100'
  on-tertiary-fixed-variant: '#783200'
  background: '#0b1326'
  on-background: '#dae2fd'
  surface-variant: '#2d3449'
typography:
  display-lg:
    fontFamily: Sora
    fontSize: 48px
    fontWeight: '700'
    lineHeight: 56px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Sora
    fontSize: 32px
    fontWeight: '600'
    lineHeight: 40px
    letterSpacing: -0.01em
  headline-lg-mobile:
    fontFamily: Sora
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  headline-md:
    fontFamily: Sora
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  body-lg:
    fontFamily: Sora
    fontSize: 18px
    fontWeight: '400'
    lineHeight: 28px
  body-md:
    fontFamily: Sora
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  label-md:
    fontFamily: Sora
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 20px
    letterSpacing: 0.02em
  label-sm:
    fontFamily: Sora
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
    letterSpacing: 0.05em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  base: 8px
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  2xl: 48px
  3xl: 64px
  gutter: 24px
  margin-mobile: 16px
  margin-desktop: 40px
---

## Brand & Style

The design system evolves the Cyber-Corporate aesthetic into a more vibrant, energetic, and approachable "Cyber-Sunset" direction. It balances the precision of high-tech enterprise software with the warmth of a digital dusk. The personality is forward-leaning, innovative, and secure, yet retains a rhythmic energy through the use of chromatic depth.

The visual style blends **Corporate Modern** structure with **Glassmorphism** and **Vaporwave** influences. It utilizes deep, multi-layered dark backgrounds punctuated by luminous gradients and soft glow effects that suggest light emitting from within the interface. The result is a high-contrast environment that feels both sophisticated and high-velocity.

## Colors

The palette is anchored by a deep navy base (`#0f172a`), providing a solid foundation for the "Cyber-Sunset" spectrum. 

- **Primary (Cyan):** Used for critical actions and active states, maintaining the high-tech heritage.
- **Secondary (Electric Violet):** Provides a bridge between cold and warm tones, used for secondary actions and branding elements.
- **Tertiary (Sunset Orange):** Introduced as a high-energy accent for notifications, highlights, and status indicators.
- **Quaternary (Deep Magenta):** Adds depth to gradients and serves as a decorative accent.

**Gradients & Glows:** Surfaces should utilize subtle linear gradients (typically 45-degree angles) blending the Primary and Secondary or Secondary and Quaternary colors. Light effects should be implemented as soft "outer glows" rather than traditional drop shadows to simulate light-emitting diodes.

## Typography

This design system exclusively uses **Sora** to maintain a geometric, technical, and modern appearance across all levels. 

- **Headlines:** Use Bold or SemiBold weights to create strong visual hierarchy. For Display and Headline-LG roles, apply a subtle text-shadow glow in the primary color for a digital-screen effect.
- **Body:** Use Regular weight for optimal readability against dark backgrounds. Ensure line-height is generous (1.5x) to prevent "vibration" of high-contrast text.
- **Labels:** Utilize All-Caps and increased letter-spacing for UI labels and small metadata to reinforce the systematic, "terminal" feel of the interface.

## Layout & Spacing

The system follows a **Fluid Grid** model with a base-8 rhythm. This ensures consistent alignment across complex data visualizations and standard UI layouts.

- **Desktop:** 12-column grid with 24px gutters and 40px outer margins.
- **Tablet:** 8-column grid with 16px gutters and 24px outer margins.
- **Mobile:** 4-column grid with 16px gutters and 16px outer margins.

Spacing is used to create "grouping by proximity," where interactive elements are separated by at least 16px (md) to ensure high touch-target accessibility and visual breathing room. Large sections should be separated by 48px or 64px to emphasize the "Cyber-Sunset" depth.

## Elevation & Depth

Hierarchy is established through **Glassmorphism** and **Tonal Layering**. 

1. **Base Layer:** Deep Navy (`#0f172a`).
2. **Intermediate Layer:** Slightly lighter navy with 5% opacity Primary or Secondary color overlays.
3. **Interactive Layer (Glass):** Semi-transparent surfaces (40-60% opacity) with a background blur of 12px-20px. These surfaces feature a 1px "inner-glow" border (Primary or Secondary color at 20% opacity) to define the edge.
4. **Active Elevation:** Instead of standard shadows, use "Bloom" effects—soft, colored outer glows that match the element's primary accent color. The blur should be expansive (20px+) but the opacity low (10-15%) to avoid clutter.

## Shapes

The shape language is defined by the **Rounded Eight** principle (0.5rem / 8px). This provides a balance between the "sharpness" of high-tech military/corporate gear and the "softness" required for modern consumer software.

- **Small Components (Buttons, Inputs):** 8px (0.5rem) corner radius.
- **Large Components (Cards, Modals):** 16px (1rem) corner radius.
- **Chips & Status Pills:** Fully rounded (32px+) to contrast against the structured grid elements.

## Components

- **Buttons:** Primary buttons use a linear gradient from Cyan to Electric Violet with white text. Hover states should increase the "Bloom" intensity. Ghost buttons use a 1px Cyan border with a 5% fill.
- **Input Fields:** Dark navy background with a 1px subtle border. On focus, the border glows Cyan and the background blur increases.
- **Cards:** Glassmorphic containers with a subtle 45-degree gradient "shine" moving across the surface. Use 16px padding as the standard.
- **Chips:** Small, pill-shaped markers. For "Active" or "Success," use the Sunset Orange accent to draw immediate attention.
- **Lists:** Items separated by a low-opacity divider. Selection states should use a subtle left-aligned accent bar in the Primary color.
- **Progress Bars:** Dual-gradient fills (Violet to Magenta) to emphasize movement and "energy flow" within the system.