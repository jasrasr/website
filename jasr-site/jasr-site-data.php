<?php
declare(strict_types=1);

const SITE_ORIGIN = 'https://jasr.me';
const SITE_NAME = 'jasr.me';
const SITE_TITLE = 'Jason Lamb · Projects & Short Links';
const SITE_DESCRIPTION = 'Explore Jason Lamb’s web projects, tech tools, and short links, including browser utilities, games, and automation experiments.';
const CONTACT_FORM = 'https://jasonlamb.me/contact/';
const PRIVACY_PAGE = 'https://jasonlamb.me/privacy/';
const PRIVACY_EMAIL = 'privacy@jasonlamb.me';
const OWNER_PROFILES = [
    'https://jasonlamb.me/about/',
    'https://github.com/jasrasr',
    'https://www.linkedin.com/in/jasonnlamb',
];

// Canonical, public destinations intended for indexing and agent discovery.
const PUBLIC_PAGES = [
    ['/', SITE_TITLE, SITE_DESCRIPTION, 'CollectionPage'],
    ['/about', 'About jasr.me', 'Learn about the site and its operator, Jason Lamb.', 'AboutPage'],
    ['/terms', 'Terms of use', 'How to use the public projects, short links, and agent resources on jasr.me.', 'WebPage'],
    ['/links.html', 'Short links', 'An additional index of short links published by Jason Lamb.', 'CollectionPage'],
    ['/github/projects/', 'Project catalogue', 'Browse Jason Lamb’s featured web projects.', 'CollectionPage'],
    ['/github/blog/', 'Project blog', 'Posts about projects, development, and experiments.', 'Blog'],
    ['/github/ai-model-timeline/', 'AI Model Release Timeline', 'A source-linked chronology of AI model releases.', 'WebApplication'],
    ['/password-generator/', 'Password Generator', 'A browser-based random password generator.', 'WebApplication'],
    ['/github/coin-flip/', 'Coin Flip', 'A browser coin-flip game with keyboard controls.', 'WebApplication'],
    ['/github/matching-game/', 'Matching Game', 'A browser color-memory game.', 'WebApplication'],
    ['/github/super-tic-tac-toe/', 'Super Tic-Tac-Toe', 'A browser game played across nine linked boards.', 'WebApplication'],
    ['/github/oregon-trail/', 'Oregon Trail', 'A browser-based historical trail simulation.', 'WebApplication'],
    ['/github/dell-service-tag/', 'Dell Service Tag Lookup', 'Open the corresponding Dell support page from a service tag.', 'WebApplication'],
];

function siteJson(mixed $value): string
{
    return json_encode($value, JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG);
}

function siteProjects(): array
{
    return array_map(static fn (array $page): array => [
        'name' => $page[1],
        'description' => $page[2],
        'url' => SITE_ORIGIN . $page[0],
    ], array_slice(PUBLIC_PAGES, 4));
}

function siteSchema(): array
{
    $owner = SITE_ORIGIN . '/#jason-lamb';
    $publisher = SITE_ORIGIN . '/#publisher';
    $website = SITE_ORIGIN . '/#website';
    $catalog = SITE_ORIGIN . '/#projects';
    $profiles = OWNER_PROFILES;
    $projects = array_slice(PUBLIC_PAGES, 4);

    return [
        '@context' => 'https://schema.org',
        '@graph' => [
            [
                '@type' => 'Organization',
                '@id' => $publisher,
                'name' => 'jasr.me',
                'description' => 'Independent publisher of Jason Lamb’s web projects and short links.',
                'url' => SITE_ORIGIN . '/',
                'founder' => ['@id' => $owner],
                'sameAs' => $profiles,
                'contactPoint' => [
                    ['@type' => 'ContactPoint', 'contactType' => 'general inquiries', 'url' => CONTACT_FORM],
                    ['@type' => 'ContactPoint', 'contactType' => 'privacy inquiries', 'email' => PRIVACY_EMAIL, 'url' => PRIVACY_PAGE],
                ],
            ],
            [
                '@type' => 'Person',
                '@id' => $owner,
                'name' => 'Jason Lamb',
                'url' => $profiles[0],
                'sameAs' => array_slice($profiles, 1),
            ],
            [
                '@type' => 'WebSite',
                '@id' => $website,
                'name' => SITE_NAME,
                'url' => SITE_ORIGIN . '/',
                'description' => SITE_DESCRIPTION,
                'publisher' => ['@id' => $publisher],
                'inLanguage' => 'en',
            ],
            [
                '@type' => 'CollectionPage',
                '@id' => SITE_ORIGIN . '/#homepage',
                'name' => SITE_TITLE,
                'url' => SITE_ORIGIN . '/',
                'description' => SITE_DESCRIPTION,
                'isPartOf' => ['@id' => $website],
                'mainEntity' => ['@id' => $catalog],
            ],
            [
                '@type' => 'ItemList',
                '@id' => $catalog,
                'name' => 'Public projects',
                'itemListElement' => array_map(
                    static fn (array $page, int $index): array => [
                        '@type' => 'ListItem',
                        'position' => $index + 1,
                        'item' => [
                            '@type' => $page[3],
                            'url' => SITE_ORIGIN . $page[0],
                            'name' => $page[1],
                            'description' => $page[2],
                        ],
                    ],
                    $projects,
                    array_keys($projects)
                ),
            ],
        ],
    ];
}
