import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { H1, H2, H3, Body, Byline } from '@/components/ui/typography'

export default function StyleGuidePage() {
  return (
    <div className="min-h-screen bg-kotak-white">
      {/* Hero Section - Red Dominant */}
      <section className="bg-kotak-red text-kotak-white p-8 md:p-12">
        <div className="max-w-6xl mx-auto">
          <H1 className="text-kotak-white mb-4">Kotak Vendor Management System</H1>
          <Byline className="text-kotak-white">Faidey ka insurance</Byline>
        </div>
      </section>

      {/* Content Section - Light Dominant */}
      <section className="max-w-6xl mx-auto p-8 space-y-12">
        {/* Typography */}
        <div>
          <H2 className="mb-6">Typography</H2>
          <div className="space-y-4">
            <div>
              <H1>Heading 1 - Kotak Red</H1>
              <p className="text-sm text-kotak-grey1 mt-1">3xl/4xl, semibold, tracking-tight</p>
            </div>
            <div>
              <H2>Heading 2 - Kotak Blue</H2>
              <p className="text-sm text-kotak-grey1 mt-1">2xl/3xl, semibold, tracking-tight</p>
            </div>
            <div>
              <H3>Heading 3 - Kotak Black</H3>
              <p className="text-sm text-kotak-grey1 mt-1">xl/2xl, semibold, tracking-tight</p>
            </div>
            <div>
              <Body>Body text - This is the primary body copy for Kotak's digital experience. It uses the Kotak Sans font family with relaxed leading for optimal readability.</Body>
              <p className="text-sm text-kotak-grey1 mt-1">sm/base, leading-relaxed</p>
            </div>
            <div>
              <Byline>Byline text - Faidey ka insurance</Byline>
              <p className="text-sm text-kotak-grey1 mt-1">xs/sm, font-light</p>
            </div>
          </div>
        </div>

        {/* Colors */}
        <div>
          <H2 className="mb-6">Brand Colors</H2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <div className="h-20 bg-kotak-red rounded-lg mb-2"></div>
              <p className="text-sm font-semibold">Kotak Red</p>
              <p className="text-xs text-kotak-grey1">#FF0000</p>
            </div>
            <div>
              <div className="h-20 bg-kotak-blue rounded-lg mb-2"></div>
              <p className="text-sm font-semibold">Kotak Blue</p>
              <p className="text-xs text-kotak-grey1">#003366</p>
            </div>
            <div>
              <div className="h-20 bg-kotak-white border border-kotak-grey2 rounded-lg mb-2"></div>
              <p className="text-sm font-semibold">Kotak White</p>
              <p className="text-xs text-kotak-grey1">#FFFFFF</p>
            </div>
            <div>
              <div className="h-20 bg-kotak-black rounded-lg mb-2"></div>
              <p className="text-sm font-semibold">Kotak Black</p>
              <p className="text-xs text-kotak-grey1">#000000</p>
            </div>
          </div>

          <H3 className="mt-8 mb-4">Neutral Colors</H3>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <div>
              <div className="h-20 bg-kotak-grey1 rounded-lg mb-2"></div>
              <p className="text-sm font-semibold">Grey 1</p>
              <p className="text-xs text-kotak-grey1">#000000</p>
            </div>
            <div>
              <div className="h-20 bg-kotak-grey2 rounded-lg mb-2"></div>
              <p className="text-sm font-semibold">Grey 2</p>
              <p className="text-xs text-kotak-grey1">#d1d3d4</p>
            </div>
            <div>
              <div className="h-20 bg-kotak-grey3 rounded-lg mb-2"></div>
              <p className="text-sm font-semibold">Grey 3</p>
              <p className="text-xs text-kotak-grey1">#ebebec</p>
            </div>
          </div>

          <H3 className="mt-8 mb-4">Accent Colors</H3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <div className="h-20 bg-kotak-yellow rounded-lg mb-2"></div>
              <p className="text-sm font-semibold">Yellow</p>
              <p className="text-xs text-kotak-grey1">#FFCC33</p>
            </div>
            <div>
              <div className="h-20 bg-kotak-green rounded-lg mb-2"></div>
              <p className="text-sm font-semibold">Green</p>
              <p className="text-xs text-kotak-grey1">#C1CD23</p>
            </div>
            <div>
              <div className="h-20 bg-kotak-olive rounded-lg mb-2"></div>
              <p className="text-sm font-semibold">Olive</p>
              <p className="text-xs text-kotak-grey1">#82772D</p>
            </div>
            <div>
              <div className="h-20 bg-kotak-teal rounded-lg mb-2"></div>
              <p className="text-sm font-semibold">Teal</p>
              <p className="text-xs text-kotak-grey1">#005568</p>
            </div>
          </div>
        </div>

        {/* Buttons */}
        <div>
          <H2 className="mb-6">Buttons</H2>
          <div className="flex flex-wrap gap-4">
            <Button>Primary Button</Button>
            <Button variant="outline">Secondary Button</Button>
            <Button variant="ghost">Ghost Button</Button>
            <Button variant="link">Link Button</Button>
            <Button variant="destructive">Destructive Button</Button>
          </div>
          <div className="flex flex-wrap gap-4 mt-4">
            <Button size="sm">Small</Button>
            <Button size="default">Default</Button>
            <Button size="lg">Large</Button>
          </div>
        </div>

        {/* Badges */}
        <div>
          <H2 className="mb-6">Badges</H2>
          <div className="flex flex-wrap gap-4">
            <Badge>Default</Badge>
            <Badge variant="secondary">Secondary</Badge>
            <Badge variant="info">Info</Badge>
            <Badge variant="success">Success</Badge>
            <Badge variant="warning">Warning</Badge>
            <Badge variant="outline">Outline</Badge>
          </div>
        </div>

        {/* Cards */}
        <div>
          <H2 className="mb-6">Cards</H2>
          <div className="grid md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-kotak-red">Card Title</CardTitle>
                <CardDescription className="text-kotak-grey1">Card description goes here</CardDescription>
              </CardHeader>
              <CardContent>
                <Body>This is a card component styled with Kotak brand colors. Cards use white background with grey borders.</Body>
              </CardContent>
            </Card>

            <Card className="bg-kotak-grey3">
              <CardHeader>
                <CardTitle className="text-kotak-blue">Alternate Card</CardTitle>
                <CardDescription className="text-kotak-grey1">With grey background</CardDescription>
              </CardHeader>
              <CardContent>
                <Body>Cards can also use the grey3 background for content-heavy layouts while maintaining readability.</Body>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Red Accent Section */}
        <Card className="bg-kotak-red text-kotak-white border-kotak-red">
          <CardHeader>
            <CardTitle className="text-kotak-white">Red Accent Card</CardTitle>
            <CardDescription className="text-kotak-white/80">For promotional content</CardDescription>
          </CardHeader>
          <CardContent>
            <Body className="text-kotak-white">Use red-dominant sections for hero areas, banners, and key promotional messages. Maintain approximately 3:1 ratio with light backgrounds.</Body>
            <div className="mt-4">
              <Button variant="outline" className="bg-kotak-white text-kotak-red hover:bg-kotak-grey3">
                Call to Action
              </Button>
            </div>
          </CardContent>
        </Card>
      </section>
    </div>
  )
}
