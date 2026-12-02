<?php
/**
 * Plugin Name: TOMOFONT
 * Description: Font family, size and weight controls for selected text and whole text blocks in the WordPress block editor.
 * Version: 1.2.27
 * Requires at least: 6.5
 * Requires PHP: 7.4
 * License: GPL-2.0-or-later
 * License URI: https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain: tomofont
 * Domain Path: /languages
 */
if ( ! defined( 'ABSPATH' ) ) { exit; }
if ( ! defined( 'TOMOFONT_FREE_VERSION' ) ) { define( 'TOMOFONT_FREE_VERSION', '1.2.27' ); }

add_action( 'enqueue_block_editor_assets', function () {
    wp_enqueue_script(
        'tomofont-editor',
        plugins_url( 'assets/editor.js', __FILE__ ),
        array( 'wp-element', 'wp-rich-text', 'wp-block-editor', 'wp-blocks', 'wp-components', 'wp-data', 'wp-hooks' ),
        TOMOFONT_FREE_VERSION,
        true
    );
    wp_enqueue_style( 'tomofont-editor', plugins_url( 'assets/editor.css', __FILE__ ), array(), TOMOFONT_FREE_VERSION );
} );


/** Store inherited block typography in the block comment, not saved HTML.
 *  The render filter applies it at display time to avoid Gutenberg validation errors.
 */
function tomofont_block_supported( $block_name ) {
    return in_array( $block_name, array( 'core/paragraph', 'core/heading', 'core/list-item', 'core/button' ), true );
}
add_filter( 'register_block_type_args', function ( $args, $block_name ) {
    if ( ! tomofont_block_supported( $block_name ) ) { return $args; }
    if ( ! isset( $args['attributes'] ) || ! is_array( $args['attributes'] ) ) { $args['attributes'] = array(); }
    $args['attributes']['tomofontBlock'] = array( 'type' => 'object' );
    return $args;
}, 10, 2 );

// Register before core blocks initialize in the browser. This attribute is
// serialized in the Gutenberg comment only and never alters the save markup.
add_action( 'enqueue_block_editor_assets', function () {
    wp_add_inline_script( 'wp-blocks', <<<'JS'
(function () {
  if (!window.wp || !wp.hooks) return;
  wp.hooks.addFilter('blocks.registerBlockType', 'tomofont/inherited-block-attribute', function (settings, name) {
    if (['core/paragraph', 'core/heading', 'core/list-item', 'core/button'].indexOf(name) === -1) return settings;
    return Object.assign({}, settings, { attributes: Object.assign({}, settings.attributes, {
      tomofontBlock: { type: 'object' }
    }) });
  });
})();
JS
    , 'after' );
}, 1 );

/** Validate serialized block-font settings before turning them into CSS. */
function tomofont_block_style( $raw ) {
    if ( ! is_array( $raw ) ) { return ''; }
    $css = array();
    if ( isset( $raw['family'] ) && is_string( $raw['family'] ) ) {
        $family = $raw['family'];
        if ( '' !== $family && strlen( $family ) <= 200 && ! preg_match( '/[;{}<>"\x00-\x1F]/u', $family ) && false === strpos( $family, chr(92) ) ) {
            $known = array( 'serif', 'sans-serif', 'monospace' );
            if ( in_array( $family, $known, true ) ) {
                $value = $family;
            } else {
                $value = "'" . str_replace( "'", '', $family ) . "',sans-serif";
                foreach ( tomofont_wordpress_fonts() as $installed ) {
                    if ( $installed['name'] === $family ) { $value = $installed['css']; break; }
                }
            }
            $css[] = 'font-family:' . $value;
        }
    }
    if ( isset( $raw['size'] ) && preg_match( '/^([1-9]\d?|1\d\d|200)$/', (string) $raw['size'] ) ) {
        $size = (int) $raw['size'];
        if ( $size >= 8 && $size <= 200 ) { $css[] = 'font-size:' . $size . 'px'; }
    }
    if ( isset( $raw['weight'] ) && preg_match( '/^[1-9]00$/', (string) $raw['weight'] ) ) {
        $css[] = 'font-weight:' . $raw['weight'];
    }
    return implode( ';', $css );
}

// Add baseline styles at rendering, without changing the saved block HTML.
add_filter( 'render_block', function ( $content, $block ) {
    if ( ! isset( $block['blockName'] ) || ! tomofont_block_supported( $block['blockName'] ) ||
         empty( $block['attrs']['tomofontBlock'] ) || ! is_array( $block['attrs']['tomofontBlock'] ) ||
         ! class_exists( 'WP_HTML_Tag_Processor' ) ) { return $content; }
    $style = tomofont_block_style( $block['attrs']['tomofontBlock'] );
    if ( ! $style ) { return $content; }
    $tags = new WP_HTML_Tag_Processor( $content );
    if ( ! $tags->next_tag() ) { return $content; }
    $prior_style = (string) $tags->get_attribute( 'style' );
    $tags->set_attribute( 'style', rtrim( $prior_style, '; ' ) . ( $prior_style ? ';' : '' ) . $style );
    $prior_class = (string) $tags->get_attribute( 'class' );
    $tags->set_attribute( 'class', trim( $prior_class . ' tomofont-block' ) );
    return $tags->get_updated_html();
}, 10, 2 );

// The button's editable text lives inside the block wrapper (<a>), so ensure
// it inherits the baseline; inline-selected text inside <a> can still override.
add_action( 'wp_enqueue_scripts', function () {
    wp_enqueue_style( 'tomofont-block', plugins_url( 'assets/block.css', __FILE__ ), array(), TOMOFONT_FREE_VERSION );
} );

/** Curated catalog. Names only; no font files are bundled or preloaded. */
function tomofont_japanese_font_list() {
    return array(
        'Noto Sans JP', 'Noto Serif JP', 'Zen Maru Gothic', 'Zen Kaku Gothic New',
        'Shippori Mincho', 'M PLUS 1p', 'Dela Gothic One', 'Kosugi', 'Kosugi Maru',
        'Sawarabi Gothic', 'Sawarabi Mincho', 'Kaisei Decol', 'Kaisei Opti',
        'Kaisei HarunoUmi', 'Kiwi Maru', 'Yusei Magic', 'Hachi Maru Pop',
        'DotGothic16', 'Reggae One', 'RocknRoll One', 'Mochiy Pop One',
        'Mochiy Pop P One', 'M PLUS Rounded 1c', 'M PLUS 1 Code',
        'BIZ UDPGothic', 'BIZ UDPMincho', 'IBM Plex Sans JP', 'Klee One',
        'Rampart One', 'Stick',
        'M PLUS 1', 'M PLUS 2', 'Murecho', 'Zen Kaku Gothic Antique',
        'Zen Old Mincho', 'Zen Antique', 'Zen Antique Soft', 'Zen Kurenaido',
        'Shippori Mincho B1', 'Shippori Antique', 'Shippori Antique B1',
        'BIZ UDMincho', 'BIZ UDGothic', 'Hina Mincho', 'Kaisei Tokumin',
        'New Tegomin', 'Yomogi', 'Yuji Boku', 'Yuji Mai', 'Yuji Syuku',
        'Potta One', 'Train One', 'Zen Tokyo Zoo', 'Zen Dots',
        'Zen Loop'
    );
}
/** Japanese-facing labels; keep the original CSS family value unchanged. */
function tomofont_japanese_labels() {
    return array(
        'Noto Sans JP' => array( 'category' => 'ゴシック', 'label' => 'Noto Sans JP' ),
        'Noto Serif JP' => array( 'category' => '明朝', 'label' => 'Noto Serif JP' ),
        'Zen Maru Gothic' => array( 'category' => '丸ゴシック', 'label' => 'Zen丸ゴシック' ),
        'Zen Kaku Gothic New' => array( 'category' => 'ゴシック', 'label' => 'Zen角ゴシック New' ),
        'Shippori Mincho' => array( 'category' => '明朝', 'label' => 'しっぽり明朝' ),
        'M PLUS 1p' => array( 'category' => 'ゴシック', 'label' => 'M PLUS 1p' ),
        'Dela Gothic One' => array( 'category' => 'デザイン', 'label' => 'デラゴシック' ),
        'Kosugi' => array( 'category' => 'ゴシック', 'label' => '小杉ゴシック' ),
        'Kosugi Maru' => array( 'category' => '丸ゴシック', 'label' => '小杉丸ゴシック' ),
        'Sawarabi Gothic' => array( 'category' => 'ゴシック', 'label' => 'さわらびゴシック' ),
        'Sawarabi Mincho' => array( 'category' => '明朝', 'label' => 'さわらび明朝' ),
        'Kaisei Decol' => array( 'category' => '明朝', 'label' => '解星デコール' ),
        'Kaisei Opti' => array( 'category' => '明朝', 'label' => '解星オプティ' ),
        'Kaisei HarunoUmi' => array( 'category' => '明朝', 'label' => '解星 春の海' ),
        'Kiwi Maru' => array( 'category' => '丸ゴシック', 'label' => 'キウイ丸' ),
        'Yusei Magic' => array( 'category' => '手書き・ポップ', 'label' => '油性マジック' ),
        'Hachi Maru Pop' => array( 'category' => '手書き・ポップ', 'label' => 'はちまるポップ' ),
        'DotGothic16' => array( 'category' => 'デザイン', 'label' => 'ドットゴシック16' ),
        'Reggae One' => array( 'category' => 'デザイン', 'label' => 'レゲエ One' ),
        'RocknRoll One' => array( 'category' => 'デザイン', 'label' => 'ロックンロール One' ),
        'Mochiy Pop One' => array( 'category' => '手書き・ポップ', 'label' => 'もちポップ One' ),
        'Mochiy Pop P One' => array( 'category' => '手書き・ポップ', 'label' => 'もちポップ P One' ),
        'M PLUS Rounded 1c' => array( 'category' => '丸ゴシック', 'label' => 'M PLUS Rounded 1c' ),
        'M PLUS 1 Code' => array( 'category' => 'ゴシック', 'label' => 'M PLUS 1 Code' ),
        'BIZ UDPGothic' => array( 'category' => 'ゴシック', 'label' => 'BIZ UDPゴシック' ),
        'BIZ UDPMincho' => array( 'category' => '明朝', 'label' => 'BIZ UDP明朝' ),
        'IBM Plex Sans JP' => array( 'category' => 'ゴシック', 'label' => 'IBM Plex Sans JP' ),
        'Klee One' => array( 'category' => '教科書・手書き', 'label' => 'クレー One（教科書体風）' ),
        'Rampart One' => array( 'category' => 'デザイン', 'label' => 'ランパート One' ),
        'Stick' => array( 'category' => 'デザイン', 'label' => 'スティック' ),
        'M PLUS 1' => array( 'category' => 'ゴシック', 'label' => 'M PLUS 1' ),
        'M PLUS 2' => array( 'category' => 'ゴシック', 'label' => 'M PLUS 2' ),
        'Murecho' => array( 'category' => 'ゴシック', 'label' => 'むれちょう' ),
        'Zen Kaku Gothic Antique' => array( 'category' => 'ゴシック', 'label' => 'Zen角ゴシック Antique' ),
        'Zen Old Mincho' => array( 'category' => '明朝', 'label' => 'Zenオールド明朝' ),
        'Zen Antique' => array( 'category' => '明朝', 'label' => 'Zenアンチック' ),
        'Zen Antique Soft' => array( 'category' => '明朝', 'label' => 'Zenアンチック Soft' ),
        'Zen Kurenaido' => array( 'category' => 'ゴシック', 'label' => 'Zen紅道' ),
        'Shippori Mincho B1' => array( 'category' => '明朝', 'label' => 'しっぽり明朝 B1' ),
        'Shippori Antique' => array( 'category' => 'ゴシック', 'label' => 'しっぽりアンチック' ),
        'Shippori Antique B1' => array( 'category' => 'ゴシック', 'label' => 'しっぽりアンチック B1' ),
        'BIZ UDMincho' => array( 'category' => '明朝', 'label' => 'BIZ UD明朝' ),
        'BIZ UDGothic' => array( 'category' => 'ゴシック', 'label' => 'BIZ UDゴシック' ),
        'Hina Mincho' => array( 'category' => '明朝', 'label' => 'ひな明朝' ),
        'Kaisei Tokumin' => array( 'category' => '明朝', 'label' => '解星 特ミン' ),
        'New Tegomin' => array( 'category' => '明朝', 'label' => 'ニュー テゴミン' ),
        'Yomogi' => array( 'category' => '教科書・手書き', 'label' => 'よもぎ' ),
        'Yuji Boku' => array( 'category' => '筆文字・行書風', 'label' => '佑字 朴' ),
        'Yuji Mai' => array( 'category' => '筆文字・行書風', 'label' => '佑字 舞' ),
        'Yuji Syuku' => array( 'category' => '筆文字・行書風', 'label' => '佑字 肅' ),
        'Potta One' => array( 'category' => 'デザイン', 'label' => 'ポッタ One' ),
        'Train One' => array( 'category' => 'デザイン', 'label' => 'トレイン One' ),
        'Zen Tokyo Zoo' => array( 'category' => 'デザイン', 'label' => 'Zen東京ズー' ),
        'Zen Dots' => array( 'category' => 'デザイン', 'label' => 'Zenドッツ' ),
        'Zen Loop' => array( 'category' => 'デザイン', 'label' => 'Zenループ' ),
    );
}

function tomofont_latin_font_list() {
    return array(
        'Roboto', 'Open Sans', 'Lora', 'Montserrat', 'Poppins',
        'Inter', 'Oswald', 'Playfair Display', 'Merriweather', 'Nunito',
        'Raleway', 'DM Sans', 'Cormorant Garamond', 'Libre Baskerville', 'Lato',
        'Source Sans 3', 'Roboto Slab', 'Roboto Condensed', 'PT Sans', 'PT Serif',
        'Noto Sans', 'Noto Serif', 'Ubuntu', 'Work Sans', 'Manrope',
        'Rubik', 'Mulish', 'Outfit', 'Plus Jakarta Sans', 'Urbanist',
        'Quicksand', 'Karla', 'Barlow', 'Barlow Condensed', 'Figtree',
        'Sora', 'Archivo', 'Cabin', 'Josefin Sans', 'Comfortaa',
        'Bebas Neue', 'Anton', 'Abril Fatface', 'Cinzel', 'EB Garamond',
        'Crimson Text', 'Space Grotesk', 'Space Mono', 'Fira Sans', 'Fira Code',
        'JetBrains Mono', 'Source Code Pro', 'DM Serif Display', 'Dancing Script', 'Caveat',
        'Pacifico', 'Great Vibes', 'Bungee', 'Bungee Shade', 'Bungee Inline',
        'Bungee Outline', 'Monoton', 'Righteous', 'Black Ops One', 'Alfa Slab One',
        'Titan One', 'Luckiest Guy', 'Fredoka', 'Lilita One', 'Rowdies',
        'Fascinate', 'Fascinate Inline', 'Rye', 'Special Elite', 'Rubik Mono One',
        'Orbitron', 'Audiowide', 'Press Start 2P', 'Silkscreen', 'Rubik Glitch',
        'Fredericka the Great', 'Poiret One', 'Londrina Outline', 'Londrina Shadow', 'Cinzel Decorative',
        'UnifrakturCook', 'UnifrakturMaguntia', 'Pirata One', 'Gravitas One', 'Bodoni Moda',
        'Fraunces', 'Italiana', 'Prata', 'Yeseva One', 'Gloock',
        'DM Serif Text', 'Instrument Serif', 'Lobster', 'Lobster Two', 'Satisfy',
        'Sacramento', 'Allura', 'Alex Brush', 'Parisienne', 'Tangerine',
        'Cookie', 'Courgette', 'Kaushan Script', 'Permanent Marker', 'Kalam',
        'Shadows Into Light', 'Indie Flower', 'Amatic SC', 'Gloria Hallelujah', 'Patrick Hand',
        'Handlee', 'Rock Salt', 'Architects Daughter', 'Covered By Your Grace', 'Cedarville Cursive',
        'Teko', 'Fjalla One', 'Staatliches', 'Tinos', 'Cormorant Unicase',
        'Changa One', 'Ultra', 'Vast Shadow', 'Paytone One'
    );
}
function tomofont_font_list() {
    return array_values( array_unique( array_merge( tomofont_japanese_font_list(), tomofont_latin_font_list() ) ) );
}

/** WordPress theme/Global Styles and the per-site Font Library. No external API required. */
function tomofont_wordpress_fonts() {
    // Reuse the result during this request; editor data and CSS both need it.
    static $cached = null;
    if ( null !== $cached ) { return $cached; }

    $all = array();
    $settings = function_exists( 'wp_get_global_settings' ) ? wp_get_global_settings( array( 'typography', 'fontFamilies' ) ) : array();
    if ( is_array( $settings ) ) {
        foreach ( $settings as $group ) {
            if ( ! is_array( $group ) ) { continue; }
            foreach ( $group as $font ) {
                if ( is_array( $font ) ) { $all[] = $font; }
            }
        }
    }

    // Fetch library faces in one query rather than one query per family.
    $posts = get_posts( array( 'post_type' => 'wp_font_family', 'post_status' => 'publish', 'numberposts' => 200, 'suppress_filters' => false ) );
    $families_by_id = array();
    foreach ( $posts as $post ) {
        $font = json_decode( $post->post_content, true );
        if ( ! is_array( $font ) || empty( $font['fontFamily'] ) ) { continue; }
        $font['fontFace'] = array();
        $families_by_id[ (int) $post->ID ] = $font;
    }
    if ( $families_by_id ) {
        $faces = get_posts( array(
            'post_type' => 'wp_font_face', 'post_status' => 'publish',
            'post_parent__in' => array_keys( $families_by_id ),
            'numberposts' => 2000, 'suppress_filters' => false,
        ) );
        foreach ( $faces as $face_post ) {
            $id = (int) $face_post->post_parent;
            if ( ! isset( $families_by_id[ $id ] ) ) { continue; }
            $face = json_decode( $face_post->post_content, true );
            if ( is_array( $face ) ) { $families_by_id[ $id ]['fontFace'][] = $face; }
        }
        $all = array_merge( $all, array_values( $families_by_id ) );
    }

    $found = array();
    foreach ( $all as $font ) {
        $name = isset( $font['name'] ) && is_string( $font['name'] ) ? trim( $font['name'] ) : '';
        $family = isset( $font['fontFamily'] ) && is_string( $font['fontFamily'] ) ? trim( $font['fontFamily'] ) : '';
        if ( ! $name || ! $family || strlen( $name ) > 150 || strlen( $family ) > 300 ) { continue; }
        if ( preg_match( '/[{};<>\x00-\x1f]/', $family ) ) { continue; }
        $found[ $name ] = array( 'name' => $name, 'css' => $family, 'faces' => isset( $font['fontFace'] ) && is_array( $font['fontFace'] ) ? $font['fontFace'] : array() );
    }
    $cached = array_values( $found );
    return $cached;
}

/** Return known supported 100-step weights, or null when metadata is absent. */
function tomofont_installed_weights( $faces ) {
    if ( ! is_array( $faces ) || ! $faces ) { return null; }
    $weights = array();
    foreach ( $faces as $face ) {
        if ( ! is_array( $face ) || ! isset( $face['fontWeight'] ) ) { return null; }
        $raw = trim( (string) $face['fontWeight'] );
        if ( 'normal' === $raw ) { $raw = '400'; }
        if ( 'bold' === $raw ) { $raw = '700'; }
        if ( ! preg_match( '/^([1-9]00)(?:\s+([1-9]00))?$/', $raw, $match ) ) { return null; }
        $first = (int) $match[1];
        $last = isset( $match[2] ) ? (int) $match[2] : $first;
        if ( $last < $first ) { return null; }
        for ( $weight = $first; $weight <= $last; $weight += 100 ) {
            $weights[ $weight ] = true;
        }
    }
    $result = array_keys( $weights );
    sort( $result, SORT_NUMERIC );
    return $result;
}

/** Font-face declarations, not font binaries. Only actually used fonts get downloaded by browser. */
function tomofont_font_face_css( $families, $only = null ) {
    $result = '';
    foreach ( $families as $font ) {
        if ( null !== $only && ! in_array( $font['name'], $only, true ) ) { continue; }
        foreach ( $font['faces'] as $face ) {
            $src = isset( $face['src'] ) ? $face['src'] : '';
            if ( is_array( $src ) ) { $src = reset( $src ); }
            if ( ! is_string( $src ) || ! $src ) { continue; }
            // Resolve theme.json file paths in theme fonts; library uploads have absolute URLs.
            if ( 0 === strpos( $src, 'file:./' ) ) { $src = get_theme_file_uri( substr( $src, 7 ) ); }
            // Old Font Library entries may still reference the site's pre-HTTPS URL.
            $site_url = site_url();
            if ( 'https' === wp_parse_url( $site_url, PHP_URL_SCHEME ) &&
                'http' === wp_parse_url( $src, PHP_URL_SCHEME ) &&
                wp_parse_url( $src, PHP_URL_HOST ) === wp_parse_url( $site_url, PHP_URL_HOST ) ) {
                $src = set_url_scheme( $src, 'https' );
            }
            if ( ! wp_http_validate_url( $src ) || 'https' !== wp_parse_url( $src, PHP_URL_SCHEME ) ) { continue; }
            $css_family = isset( $face['fontFamily'] ) && is_string( $face['fontFamily'] ) ? $face['fontFamily'] : $font['name'];
            $css_family = str_replace( array( chr(92), chr(34), chr(39), ';', '{', '}' ), '', $css_family );
            $weight = isset( $face['fontWeight'] ) && preg_match( '/^[1-9]00(?: [1-9]00)?$/', (string) $face['fontWeight'] ) ? $face['fontWeight'] : '400';
            $style = isset( $face['fontStyle'] ) && in_array( $face['fontStyle'], array( 'normal', 'italic', 'oblique' ), true ) ? $face['fontStyle'] : 'normal';
            $result .= '@font-face{font-family:"' . esc_attr( $css_family ) . '";src:url("' . esc_url( $src ) . '");font-weight:' . $weight . ';font-style:' . $style . ';font-display:swap;}';
        }
    }
    return $result;
}

add_action( 'enqueue_block_editor_assets', function () {
    $installed = tomofont_wordpress_fonts();
    $list = array();
    foreach ( $installed as $font ) { $list[] = array( 'name' => $font['name'], 'css' => $font['css'], 'weights' => tomofont_installed_weights( $font['faces'] ) ); }
    // Localized in PHP so translation works without extra JavaScript libraries.
    // The same plugin ZIP supports English and Japanese, and translators can add more languages.
    $labels = array(
        'addedFontNote' => __( '☆ indicates a font added to WordPress.', 'tomofont' ),
        'libraryNote' => __( 'Fonts added to WordPress appear after reloading the editor.', 'tomofont' ),
        'starFilter' => __( 'Show added fonts only', 'tomofont' ),
        'noAddedFonts' => __( 'No fonts have been added.', 'tomofont' ),
        'unchanged' => __( 'No change', 'tomofont' ),
        'selectFirst' => __( 'Select some text first.', 'tomofont' ),
        'close' => __( 'Close', 'tomofont' ),
        'fontFamily' => __( 'Font Family', 'tomofont' ),
        'fontSize' => __( 'Font Size (px)', 'tomofont' ),
        'fontWeight' => __( 'Font Weight', 'tomofont' ),
        'clearFormatting' => __( 'Clear TOMOFONT formatting', 'tomofont' ),
        'restoreBefore' => __( 'Cancel font preview (Esc)', 'tomofont' ),
        'restoreOriginalFont' => __( 'Restore original font', 'tomofont' ),
    );
    $system_labels = array(
        'Meiryo' => __( 'Meiryo (device-dependent)', 'tomofont' ),
        'Yu Gothic' => __( 'Yu Gothic (device-dependent)', 'tomofont' ),
        'Yu Mincho' => __( 'Yu Mincho (device-dependent)', 'tomofont' ),
        'Hiragino Kaku Gothic ProN' => __( 'Hiragino Kaku Gothic (device-dependent)', 'tomofont' ),
        'Hiragino Mincho ProN' => __( 'Hiragino Mincho (device-dependent)', 'tomofont' ),
        'Yu Kyokasho' => __( 'Yu Kyokasho (device-dependent)', 'tomofont' ),
        'HG行書体' => __( 'HG Gyosho (device-dependent)', 'tomofont' ),
    );
    // ZIP/sideload installs may not have WordPress.org language packs yet.
    // Use WordPress gettext translations whenever available. If a Japanese
    // dashboard has no translation for a particular string, provide the
    // bundled Japanese wording without restoring the discouraged
    // load_plugin_textdomain() call. No strings are forced into other locales.
    if ( 0 === strpos( get_user_locale(), 'ja' ) ) {
        $japanese_fallbacks = array(
            'addedFontNote' => array( '☆ indicates a font added to WordPress.', '☆は外観＞フォントより追加したフォントです' ),
            'libraryNote' => array( 'Fonts added to WordPress appear after reloading the editor.', 'WordPressに追加したフォントは、編集画面を再読み込みすると反映されます。' ),
            'starFilter' => array( 'Show added fonts only', '追加フォントのみ表示' ),
            'noAddedFonts' => array( 'No fonts have been added.', '追加されたフォントはありません。' ),
            'unchanged' => array( 'No change', '変更しない' ),
            'selectFirst' => array( 'Select some text first.', '先に文字をドラッグして選択してください。' ),
            'close' => array( 'Close', '閉じる' ),
            'fontFamily' => array( 'Font Family', 'フォントの種類' ),
            'fontSize' => array( 'Font Size (px)', 'フォントサイズ (px)' ),
            'fontWeight' => array( 'Font Weight', '文字の太さ' ),
            'clearFormatting' => array( 'Clear TOMOFONT formatting', 'TOMOFONT書式を解除' ),
            'restoreBefore' => array( 'Cancel font preview (Esc)', '試し変更を取り消す（Esc）' ),
            'restoreOriginalFont' => array( 'Restore original font', '元のフォントに戻す' ),
        );
        foreach ( $japanese_fallbacks as $key => $pair ) {
            if ( isset( $labels[ $key ] ) && $labels[ $key ] === $pair[0] ) {
                $labels[ $key ] = $pair[1];
            }
        }
        $japanese_system_fallbacks = array(
            'Meiryo' => array( 'Meiryo (device-dependent)', 'メイリオ（端末依存）' ),
            'Yu Gothic' => array( 'Yu Gothic (device-dependent)', '游ゴシック（端末依存）' ),
            'Yu Mincho' => array( 'Yu Mincho (device-dependent)', '游明朝（端末依存）' ),
            'Hiragino Kaku Gothic ProN' => array( 'Hiragino Kaku Gothic (device-dependent)', 'ヒラギノ角ゴ（端末依存）' ),
            'Hiragino Mincho ProN' => array( 'Hiragino Mincho (device-dependent)', 'ヒラギノ明朝（端末依存）' ),
            'Yu Kyokasho' => array( 'Yu Kyokasho (device-dependent)', '游教科書体（端末依存）' ),
            'HG行書体' => array( 'HG Gyosho (device-dependent)', 'HG行書体（端末依存）' ),
        );
        foreach ( $japanese_system_fallbacks as $key => $pair ) {
            if ( isset( $system_labels[ $key ] ) && $system_labels[ $key ] === $pair[0] ) {
                $system_labels[ $key ] = $pair[1];
            }
        }
    }
    wp_add_inline_script( 'tomofont-editor', 'window.TOMOFONT_DATA=' . wp_json_encode( array( 'google' => tomofont_font_list(), 'japanese' => tomofont_japanese_font_list(), 'japaneseLabels' => tomofont_japanese_labels(), 'installed' => $list, 'labels' => $labels, 'systemFontLabels' => $system_labels, 'previewLocale' => get_user_locale(), 'showJapaneseNames' => 0 === strpos( get_user_locale(), 'ja' ) ), JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT ) . ';', 'before' );
    $css = tomofont_font_face_css( $installed );
    if ( $css ) { wp_add_inline_style( 'tomofont-editor', $css ); }
}, 20 );

add_action( 'wp_enqueue_scripts', function () {
    // The currently queried post may not contain the content actually shown in
    // the page. For example, SWELL can render a separate blog_parts post inside
    // the home page's main visual, including when the home page is an archive.
    $content_sources = array();
    if ( is_singular() ) {
        $post = get_queried_object();
        if ( $post instanceof WP_Post && ! empty( $post->post_content ) ) {
            $content_sources[] = $post->post_content;
        }
    }
    if ( is_front_page() && post_type_exists( 'blog_parts' ) ) {
        // Include published reusable SWELL blog parts used in the main visual.
        // This is front-page only, so ordinary pages keep the existing fast path.
        $parts = get_posts( array(
            'post_type'        => 'blog_parts',
            'post_status'      => 'publish',
            'numberposts'      => -1,
            'no_found_rows'    => true,
            'suppress_filters' => false,
            // Fetch post contents in one query; avoid one get_post_field() per part.
        ) );
        foreach ( $parts as $part ) {
            $parts_content = $part instanceof WP_Post ? $part->post_content : '';
            if ( is_string( $parts_content ) && ( false !== strpos( $parts_content, 'data-tomofont' ) || false !== strpos( $parts_content, 'tomofontBlock' ) ) ) {
                $content_sources[] = $parts_content;
            }
        }
    }
    if ( ! $content_sources ) { return; }

    $used = array();
    foreach ( $content_sources as $content ) {
        if ( false === strpos( $content, 'data-tomofont' ) && false === strpos( $content, 'tomofontBlock' ) ) { continue; }
        if ( false !== strpos( $content, 'tomofontBlock' ) ) {
            // parse_blocks() reads the serialized block attrs and nested blocks.
            $pending = parse_blocks( $content );
            while ( $pending ) {
                $part = array_pop( $pending );
                if ( ! is_array( $part ) ) { continue; }
                $settings = isset( $part['attrs']['tomofontBlock'] ) && is_array( $part['attrs']['tomofontBlock'] ) ? $part['attrs']['tomofontBlock'] : array();
                if ( isset( $settings['family'] ) && is_string( $settings['family'] ) && '' !== $settings['family'] ) {
                    $family = $settings['family'];
                    $weight = isset( $settings['weight'] ) && preg_match( '/^[1-9]00$/', (string) $settings['weight'] ) ? (string) $settings['weight'] : '400';
                    if ( ! isset( $used[ $family ] ) ) { $used[ $family ] = array(); }
                    $used[ $family ][ $weight ] = true;
                }
                foreach ( $part['innerBlocks'] ?? array() as $inner ) { $pending[] = $inner; }
            }
        }
        if ( preg_match_all( '/<span\b[^>]*>/i', $content, $tags ) ) {
            foreach ( $tags[0] as $tag ) {
                if ( ! preg_match( '/\bdata-tomofont\s*=\s*(["\'])([^"\']+)\1/i', $tag, $found ) ) { continue; }
                $family = html_entity_decode( $found[2], ENT_QUOTES, 'UTF-8' );
                $weight = '400';
                if ( preg_match( '/\bfont-weight\s*:\s*([1-9]00)\b/i', $tag, $matches ) ) { $weight = $matches[1]; }
                if ( ! isset( $used[ $family ] ) ) { $used[ $family ] = array(); }
                $used[ $family ][ $weight ] = true;
            }
        }
    }
    if ( ! $used ) { return; }

    $installed = tomofont_wordpress_fonts();
    $installed_names = array();
    foreach ( $installed as $font ) { $installed_names[ $font['name'] ] = true; }
    $google_names = array_fill_keys( tomofont_font_list(), true );
    // One request per family isolates unsupported weights: a 400 from Google
    // must not prevent other font families from loading on the same page.
    foreach ( $used as $family => $weights ) {
        if ( ! isset( $google_names[ $family ] ) || isset( $installed_names[ $family ] ) ) { continue; }
        $base = 'https://fonts.googleapis.com/css2?family=' . str_replace( '%20', '+', rawurlencode( $family ) );
        // Keep the CSS2 API URL unchanged. Appending WordPress's `ver` parameter can interfere with Google Fonts URLs.
        wp_enqueue_style( 'tomofont-google-' . substr( md5( $family . '-base' ), 0, 16 ), $base . '&display=swap', array(), null ); // phpcs:ignore WordPress.WP.EnqueuedResourceParameters.MissingVersion -- Google Fonts API controls its own cache headers; do not append a version parameter.
        foreach ( array_keys( $weights ) as $weight ) {
            if ( '400' === $weight ) { continue; }
            wp_enqueue_style(
                'tomofont-google-' . substr( md5( $family . '-' . $weight ), 0, 16 ),
                $base . ':wght@' . $weight . '&display=swap', array(), null // phpcs:ignore WordPress.WP.EnqueuedResourceParameters.MissingVersion -- Google Fonts CSS2 URL must not receive an appended version parameter.
            );
        }
    }
    $css = tomofont_font_face_css( $installed, array_keys( $used ) );
    if ( $css ) {
        wp_register_style( 'tomofont-library', false, array(), TOMOFONT_FREE_VERSION );
        wp_enqueue_style( 'tomofont-library' );
        wp_add_inline_style( 'tomofont-library', $css );
    }
}, 20 );
