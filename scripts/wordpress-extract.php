<?php
declare(strict_types=1);

// One-time source extraction. WordPress runs neither here nor in the target CMS.
require dirname(__DIR__) . '/server/qwords/tools/private-cli.php';

try {
    if (count($argv) !== 3 || !preg_match('/^[a-zA-Z0-9]+_$/D', $argv[2])) {
        throw new RuntimeException('Usage: wordpress-extract.php PRIVATE_LOOPBACK_CONFIG TABLE_PREFIX');
    }
    $config = private_cli_config($argv[1]);
    if (($config['db']['host'] ?? '') !== '127.0.0.1' || !str_ends_with($config['db']['name'] ?? '', '_source_test')) {
        throw new RuntimeException('Use the authorized backup on an isolated loopback source database.');
    }
    $db = \Visitiga\Qwords\db($config);
    $prefix = $argv[2];
    $db->exec('START TRANSACTION READ ONLY');
    $published = "p.post_status='publish' AND p.post_password='' AND p.post_type IN ('post','dt_portfolio')";
    $posts = $db->query("SELECT p.ID,p.post_name,p.post_type,p.post_title,p.post_content,p.post_excerpt,
        p.post_date_gmt,p.post_modified_gmt,u.display_name AS author
        FROM `{$prefix}posts` p LEFT JOIN `{$prefix}users` u ON u.ID=p.post_author
        WHERE $published ORDER BY p.ID")->fetchAll();
    $terms = $db->query("SELECT p.ID,t.term_id,t.name,t.slug,x.taxonomy FROM `{$prefix}posts` p
        JOIN `{$prefix}term_relationships` r ON r.object_id=p.ID
        JOIN `{$prefix}term_taxonomy` x ON x.term_taxonomy_id=r.term_taxonomy_id
        JOIN `{$prefix}terms` t ON t.term_id=x.term_id WHERE $published ORDER BY p.ID,r.term_order,t.term_id")->fetchAll();
    $metadata = $db->query("SELECT p.ID,m.meta_key,m.meta_value FROM `{$prefix}posts` p
        JOIN `{$prefix}postmeta` m ON m.post_id=p.ID WHERE $published AND (
        m.meta_key IN ('_thumbnail_id','_wpb_shortcodes_custom_css','_wpb_vc_js_status','_elementor_edit_mode',
        '_dt_project_media_items','_dt_project_options','_yoast_wpseo_title','_yoast_wpseo_metadesc','_yoast_wpseo_focuskw',
        '_yoast_wpseo_primary_category','_yoast_wpseo_primary_dt_portfolio_category','_wp_old_slug',
        'rank_math_title','rank_math_description','rank_math_focus_keyword','project_date','project_client')) ORDER BY m.meta_id")->fetchAll();
    foreach ($metadata as &$item) {
        if (str_ends_with($item['meta_key'], '_media_items') || str_ends_with($item['meta_key'], '_options')) {
            $encoded = $item['meta_value'];
            $decoded = @unserialize($encoded, ['allowed_classes'=>false,'max_depth'=>16]);
            if (is_array($decoded)) $item['meta_value'] = $decoded;
        }
    }
    unset($item);
    $keys = $db->query("SELECT m.meta_key,COUNT(*) AS count FROM `{$prefix}posts` p
        JOIN `{$prefix}postmeta` m ON m.post_id=p.ID WHERE $published GROUP BY m.meta_key ORDER BY m.meta_key")->fetchAll();
    $files = $db->query("SELECT a.ID,a.post_parent,a.post_title,a.post_excerpt,a.post_mime_type,
        f.meta_value AS file,alt.meta_value AS alt
        FROM `{$prefix}posts` a
        JOIN `{$prefix}postmeta` f ON f.post_id=a.ID AND f.meta_key='_wp_attached_file'
        LEFT JOIN `{$prefix}postmeta` alt ON alt.post_id=a.ID AND alt.meta_key='_wp_attachment_image_alt'
        LEFT JOIN `{$prefix}posts` parent ON parent.ID=a.post_parent
        WHERE a.post_type='attachment' AND a.post_status IN ('inherit','publish') AND a.post_password=''
        AND (a.post_parent=0 OR (parent.post_status='publish' AND parent.post_password=''))
        ORDER BY a.ID")->fetchAll();
    $db->exec('ROLLBACK');
    echo \Visitiga\Qwords\json_encode_safe(compact('prefix','posts','terms','metadata','keys','files')) . PHP_EOL;
} catch (Throwable $error) {
    fwrite(STDERR, $error instanceof PDOException ? "Source query failed. Check prefix and backup schema.\n" : $error->getMessage() . PHP_EOL);
    exit(1);
}
