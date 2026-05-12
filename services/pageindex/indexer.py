import sys
import os
import json
import argparse
from pathlib import Path

# Add the parent of pageindex_core to Python path
repo_path = os.path.dirname(__file__)
sys.path.append(repo_path)

from pageindex_core.client import PageIndexClient

def build_tree_index(pdf_path: str, output_dir: str, proxy_url: str = None, model: str = None, api_key: str = None):
    """
    Builds a PageIndex hierarchical tree from a PDF and saves it as JSON,
    fully supporting local proxy/enterprise LLMs through LiteLLM configurations.
    """
    pdf_name = Path(pdf_path).stem
    out_file = Path(output_dir) / f"{pdf_name}_tree.json"
    
    print(f"Building PageIndex tree for {pdf_path} (Using Local PageIndex Core)...")
    
    # Configure LiteLLM to use Proxy LLM Endpoint
    if proxy_url:
        os.environ["LITELLM_API_BASE"] = proxy_url
        os.environ["OPENAI_API_BASE"] = proxy_url  # Fallback for direct openai calls
    
    if api_key:
        os.environ["LITELLM_API_KEY"] = api_key
        os.environ["OPENAI_API_KEY"] = api_key
    else:
        # Dummy key if targeting local proxy like Ollama/vLLM without auth
        os.environ["OPENAI_API_KEY"] = "sk-dummy-key"
        os.environ["LITELLM_API_KEY"] = "sk-dummy-key"

    target_model = model if model else "ollama/llama3"
        
    try:
        # Start the client using our local copy logic
        # target_model gets prefixed with litellm/ natively by client.py if needed
        client = PageIndexClient(model=target_model)
        
        # Run indexing
        doc_id = client.index(file_path=pdf_path, mode="pdf")
        
        # Extract structure and save
        tree_structure = client.get_document_structure(doc_id)
        
        with open(out_file, 'w', encoding='utf-8') as f:
            if isinstance(tree_structure, str):
                try:
                    tree_structure = json.loads(tree_structure)
                except:
                    pass
            json.dump({"structure": tree_structure, "doc_id": doc_id}, f, indent=2)
            
        print(f"Tree index successfully saved to {out_file} via Proxy LLM!")
    except Exception as e:
        print(f"Failed to build TreeRAG index: {e}")

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Generate PageIndex tree from PDF via Local Copy")
    parser.add_argument("--pdf", required=True, help="Path to input PDF")
    parser.add_argument("--outdir", required=True, help="Directory to save the JSON tree")
    parser.add_argument("--proxy", required=False, help="Proxy URL (e.g. http://localhost:11434)")
    parser.add_argument("--model", required=False, help="Proxy Model (e.g. ollama/llama3)")
    parser.add_argument("--apikey", required=False, help="API Key for Proxy if needed")
    
    args = parser.parse_args()
    
    os.makedirs(args.outdir, exist_ok=True)
    build_tree_index(args.pdf, args.outdir, args.proxy, args.model, args.apikey)
