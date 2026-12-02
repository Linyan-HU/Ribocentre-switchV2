require "kramdown"

module Riboswitch
  class Catalogue < Jekyll::Generator
    def generate(site)
      source = File.read(site.in_source_dir("_pages", "riboswitches.md"))
      records = source.scan(%r{<tbody data-category="([^"]+)">(.*?)</tbody>}m).flat_map do |category, body|
        table = Kramdown::Document.new("<table>#{body}</table>", input: "html", html_to_native: false).root
        descendants(table, "tr").filter_map do |row|
          cells = row.children.select { |cell| cell.value == "td" }
          next if cells.empty?
          name, ligand, description, year, aliases, rfam = cells.map { |cell| label(cell).strip }
          link = descendants(cells.fetch(0), "a").fetch(0)
          path = link.attr.fetch("href").sub(%r{\Ahttps?://[^/]+}, "").sub(%r{/?\z}, "/")
          {
            "name" => name, "ligand" => ligand, "category" => category, "path" => path,
            "year" => year.match?(/\A\d{4}\z/) ? year : "Unlisted",
            "rfam" => rfam.scan(/RF\d{5}/).uniq, "description" => description, "aliases" => aliases
          }
        end
      end
      raise "No riboswitch catalogue entries found" if records.empty?
      site.data["switch_catalogue"] = {
        "rows" => records, "groups" => records.map { |r| r["category"] }.uniq,
        "rfam_count" => records.flat_map { |r| r["rfam"] }.uniq.size,
        "page_count" => records.map { |r| r["path"] }.uniq.size
      }
    end

    private

    def descendants(node, tag)
      return [node] if node.value == tag
      node.children.flat_map { |child| descendants(child, tag) }
    end

    def label(node)
      return node.value if node.type == :text
      return node.value.char if node.type == :entity
      return " " if node.value == "br"
      node.children.map { |child| label(child) }.join
    end
  end

  # Keep catalogue links in this copy while retaining genuinely external resources.
  LEGACY_HOST = %r{https?://(?:ribocentre-switch\.github\.io|riboswitch\.ribocentre\.org)(?=/)}i
  # Older pages embed their own document heads, sometimes once per table.
  # Serve their pinned libraries once per page from the preview's own origin.
  TABLE_CDN = %r{https://(?:cdn\.datatables\.net/(?:1\.12\.1|buttons/2\.2\.3)/|cdnjs\.cloudflare\.com/ajax/libs/(?:pdfmake/0\.1\.53|jszip/3\.1\.3)/)[^"']+}
  Jekyll::Hooks.register [:pages, :documents], :post_render do |page|
    next unless page.output_ext == ".html"
    base = page.site.baseurl.to_s
    output = page.output.gsub(LEGACY_HOST, base)
    output = output.gsub(%r{<script\b[^>]*src="https://code\.jquery\.com/jquery-3\.5\.1\.js"[^>]*>\s*</script>}i, "")
    output = output.gsub("https://www.ribocentre.org/js/panzoom.js", "#{base}/js/panzoom.js")
    output = output.gsub('<body onload="customize()">', '<body>') unless output.include?("function customize(")
    if output.match?(TABLE_CDN)
      seen = {}
      output = output.gsub(%r{<(?:script|link)\b[^>]*["'](#{TABLE_CDN})["'][^>]*>(?:\s*</script>)?}i) do |tag|
        url = Regexp.last_match(1)
        next "" if seen[url]
        seen[url] = true
        tag.sub(url, "#{base}/assets/vendor/tables/#{File.basename(url)}")
      end
      output = output.gsub("$.noConflict();", "")
    end
    page.output = output
  end
end
