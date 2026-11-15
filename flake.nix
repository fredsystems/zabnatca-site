{
  description = "ZAB NATCA Website Dev Flake";

  inputs = {
    nixpkgs.url = "github:nixos/nixpkgs/nixos-unstable";

    precommit-base = {
      url = "github:FredSystems/pre-commit-checks";
      inputs.nixpkgs.follows = "nixpkgs";
    };

    npm-chck.url = "github:FredSystems/npm-chck";
  };

  outputs =
    {
      self,
      precommit-base,
      nixpkgs,
      npm-chck,
    }:
    let
      eachSystem = nixpkgs.lib.genAttrs [
        "aarch64-darwin"
        "aarch64-linux"
        "x86_64-darwin"
        "x86_64-linux"
      ];
    in
    {
      checks = eachSystem (system: {
        pre-commit-check = precommit-base.lib.mkCheck {
          inherit system;

          src = ./.;

          # The site's pages link to each other with root-relative routes
          # (e.g. /bidding -> src/content/pages/bidding.md), which lychee
          # cannot resolve from the markdown sources.
          enableLinkCheck = false;

          # Binary assets must never reach the whitespace-fixing hooks. The
          # shared base already excludes .png and .jpg, but not these.
          #
          # This is not theoretical: `mixed-line-ending` and
          # `end-of-file-fixer` between them rewrote public/favicon.ico,
          # growing it by a byte. ICO happens to tolerate trailing garbage so
          # it still rendered, which is precisely what makes the failure mode
          # dangerous -- a corrupted binary that still looks fine.
          extraExcludes = [
            "\\.ico$"
            "\\.webp$"
            "\\.avif$"
            "\\.woff2?$"
          ];

          check_javascript = true;
          check_docker = true;
          check_python = false;

          javascript = {
            enableBiome = true;

            # Deliberately off. The shared `tsc` hook runs
            # `typescript-go --build <tsConfig>`, which cannot parse `.astro`
            # single-file components and cannot resolve the ambient
            # declarations Astro generates into `.astro/types.d.ts` during
            # `astro sync`. Enabling it reports fabricated errors on every
            # page in the site.
            #
            # `npm run check` (`astro check`) is the type gate instead: it
            # wraps the same TypeScript compiler but teaches it about
            # `.astro` files, and additionally validates content-collection
            # frontmatter against the Zod schemas. It runs in CI.
            enableTsc = false;

            tsConfig = "./tsconfig.json";
          };
        };
      });

      devShells = eachSystem (
        system:
        let
          pkgs = import nixpkgs {
            inherit system;
          };

          inherit (self.checks.${system}.pre-commit-check) shellHook enabledPackages;

          # Shared by both shells. Kept deliberately small: the `default`
          # shell is what CI enters for linting, so anything added here is
          # paid for on every CI run.
          commonBuildInputs =
            enabledPackages
            ++ (with pkgs; [
              nodejs
              typescript

              # Logo pipeline. The only source asset for the ZAB NATCA mark
              # is a 420x420 PNG lifted from the old WordPress install, so
              # the favicon/apple-touch/OpenGraph derivatives are generated
              # from it rather than hand-drawn. oxipng re-crushes the output
              # because ImageMagick's PNG encoder is not competitive.
              imagemagick
              oxipng
            ]);

          commonPackages = [
            npm-chck.packages.${system}.default
          ];
        in
        {
          default = pkgs.mkShell {
            packages = commonPackages;
            buildInputs = commonBuildInputs;

            shellHook = ''
              ${shellHook}
            '';
          };

          # Opt-in shell for Playwright end-to-end and accessibility runs:
          #
          #   nix develop .#e2e --command npm run test:e2e
          #
          # Split out from `default` on purpose. `playwright-driver.browsers`
          # is a ~2.1 GiB closure, and the `default` shell is what the CI
          # lint job enters -- folding the browsers into it would make every
          # markdown-lint run pull 2.1 GiB before doing any work.
          e2e = pkgs.mkShell {
            packages = commonPackages;
            buildInputs = commonBuildInputs;

            env = {
              # Playwright refuses to run its own downloaded browsers on
              # NixOS: the upstream binaries are dynamically linked against
              # an FHS layout that does not exist here. Point it at the
              # nixpkgs browser bundle instead.
              #
              # This is a lockstep dependency -- `playwright-driver` in
              # nixpkgs and `@playwright/test` in package.json must be the
              # same version, or Playwright fails with "Executable doesn't
              # exist". See the matching note in renovate.json.
              PLAYWRIGHT_BROWSERS_PATH = "${pkgs.playwright-driver.browsers}";
              PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD = "1";
            };

            shellHook = ''
              echo "playwright browsers: $PLAYWRIGHT_BROWSERS_PATH"
            '';
          };
        }
      );
    };
}
